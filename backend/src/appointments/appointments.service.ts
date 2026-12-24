import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { bookableSlotAt, type DayWindow } from '../doctors/browse/availability.rules';
import { weekdayOf } from '../doctors/browse/availability.rules';
import { zonedTimeToUtc, nextDateString } from '../doctors/timezone';
import {
  clinicDateOf,
  handoffMessage,
  isExclusionViolation,
  assertLocale,
  whatsappHandoffUrl,
  windowLabel,
} from './booking.rules';
import { priceBreakdown } from './pricing';
import { pickBiggestOffer } from '../offers/offer.rules';
import { BadRequestException } from '@nestjs/common';
import { nextQueueNumber } from './queue.rules';
import type { BookingKind, CreateAppointmentDto } from './dto/appointment.dto';

const NOT_BOOKABLE = 'This doctor is not taking bookings yet.';
const NO_LONGER_FREE = 'That time is no longer available. Please choose another.';
const NO_CONSULTATION = 'This doctor is not offering consultations.';
const COMPLAINT_NEEDED = 'Please describe the reason for your visit.';

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients can book appointments.');
  }
}

/** An offer that is running at the moment of booking (BR-16), as the booking needs it. */
interface ActiveOffer {
  id: string;
  titleAr: string;
  titleEn: string;
  /** Null for an amount offer, which has a fixed amount instead. */
  discountPercent: number | null;
  discountAmount: number | null;
  endsAt: Date;
}

/** Patient booking (card 2.4): price preview, booking with a snapshot price, and the WhatsApp handoff (D-157 to D-159).
 *  Card 6.3 adds the offer: the biggest active offer applies, stacked after the type discount (D-192). */
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  /** What the patient will pay, with their patient-type discount and the offer that would apply (FR-P14). */
  async pricePreview(actor: AuthUser, doctorId: string, kind: BookingKind = 'appointment') {
    requirePatient(actor);
    const doctor = await this.loadBookableDoctor(actor.clinicId, doctorId, kind);
    const patient = await this.loadPatient(actor.clinicId, actor.subjectId);
    const offer = await this.visitOffer(this.prisma, actor.clinicId, new Date(), doctor.specialtyId, kind);
    const price = priceBreakdown({
      doctorPrice: Number(kind === 'consultation' ? doctor.consultationPrice : doctor.price),
      typeDiscountPercent: Number(patient.patientType.discountPercent),
      offerDiscountPercent: offer?.discountPercent ?? 0,
      offerFixedPrice: offer?.discountAmount ?? undefined,
    });
    return {
      doctorId,
      kind,
      ...price,
      patientType: { nameAr: patient.patientType.nameAr, nameEn: patient.patientType.nameEn },
      offer: offer ? offerSummary(offer) : null,
    };
  }

  /** A patient books a visit for themselves. It starts as pending until the clinic confirms it. */
  async create(actor: AuthUser, dto: CreateAppointmentDto) {
    requirePatient(actor);
    return this.bookFor(actor, actor.subjectId, dto, 'pending');
  }

  /**
   * Books a visit for a patient in the clinic. Used by the patient (status pending) and by the staff desk
   * (status confirmed, card 10.7). Same price, slot and queue rules in both cases.
   */
  async bookFor(
    actor: AuthUser,
    patientId: string,
    dto: CreateAppointmentDto,
    status: 'pending' | 'confirmed',
  ) {
    const locale = assertLocale(dto.locale);
    const kind: BookingKind = dto.kind ?? 'appointment';
    const doctor = await this.loadBookableDoctor(actor.clinicId, dto.doctorId, kind);
    const patient = await this.loadPatient(actor.clinicId, patientId);
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const startsAt = new Date(dto.startsAt);
    const date = clinicDateOf(startsAt, timeZone);
    // A consultation takes no complaint and no medical history (D-205). An appointment needs one.
    const complaint = kind === 'consultation' ? '' : (dto.complaint ?? '').trim();
    if (kind === 'appointment' && complaint.length < 2) {
      throw new BadRequestException(COMPLAINT_NEEDED);
    }

    // The offer is chosen at the moment of booking (BR-16). It is read inside the transaction, under the doctor lock.
    const bookedAt = new Date();
    let offer = null as ActiveOffer | null;
    let visitWindow = null as DayWindow | null;
    let row: {
      id: string;
      startsAt: Date;
      endsAt: Date;
      status: string;
      finalPrice: unknown;
      priceSnapshot: unknown;
      kind: string;
      queueNumber: number | null;
    };
    try {
      row = await this.prisma.$transaction(async (tx) => {
        // Lock the doctor row, so two patients booking the same doctor are served one after the other (D-157).
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${doctor.id}::uuid FOR UPDATE`;

        const [windows, timeOff, busy] = await Promise.all([
          tx.doctorSchedule.findMany({
            where: { doctorId: doctor.id, clinicId: actor.clinicId, weekday: weekdayOf(date) },
            select: { weekday: true, startMinute: true, endMinute: true },
          }),
          tx.doctorTimeOff.findMany({
            where: {
              doctorId: doctor.id,
              clinicId: actor.clinicId,
              startsAt: { lt: zonedTimeToUtc(nextDateString(date), 0, timeZone) },
              endsAt: { gt: zonedTimeToUtc(date, 0, timeZone) },
            },
            select: { startsAt: true, endsAt: true },
          }),
          tx.appointment.findMany({
            where: {
              doctorId: doctor.id,
              status: { not: 'cancelled' },
              startsAt: { lt: zonedTimeToUtc(nextDateString(date), 0, timeZone) },
              endsAt: { gt: zonedTimeToUtc(date, 0, timeZone) },
            },
            select: { startsAt: true, endsAt: true },
          }),
        ]);

        // Re-check the window now, under the lock: it must be one the doctor offers today (D-157). The visit takes the
        // earliest free slot in that window (D-326).
        const found = bookableSlotAt(
          { date, timeZone, windows, slotMinutes: doctor.slotMinutes, timeOff, busy, now: new Date() },
          startsAt,
        );
        if (!found) {
          throw new ConflictException(NO_LONGER_FREE);
        }
        const { slot } = found;
        visitWindow = found.window;

        offer = await this.visitOffer(tx, actor.clinicId, bookedAt, doctor.specialtyId, kind);
        const price = priceBreakdown({
          doctorPrice: Number(kind === 'consultation' ? doctor.consultationPrice : doctor.price),
          typeDiscountPercent: Number(patient.patientType.discountPercent),
          offerDiscountPercent: offer?.discountPercent ?? 0,
          offerFixedPrice: offer?.discountAmount ?? undefined,
        });

        // Queue number for the visit's day, in booking order (D-206). The doctor lock above makes this safe.
        const queueDate = new Date(`${date}T00:00:00.000Z`);
        const taken = await tx.appointment.findMany({
          where: { doctorId: doctor.id, queueDate },
          select: { queueNumber: true },
        });
        const queueNumber = nextQueueNumber(taken.map((t) => t.queueNumber ?? 0));

        return tx.appointment.create({
          data: {
            clinicId: actor.clinicId,
            patientId,
            doctorId: doctor.id,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            status,
            kind,
            complaint,
            queueDate,
            queueNumber,
            priceSnapshot: price.doctorPrice,
            typeDiscountPercent: price.typeDiscountPercent,
            offerId: offer?.id ?? null,
            offerDiscountPercent: offer?.discountPercent ?? null,
            finalPrice: price.finalPrice,
          },
          select: {
            id: true,
            startsAt: true,
            endsAt: true,
            status: true,
            finalPrice: true,
            priceSnapshot: true,
            kind: true,
            queueNumber: true,
          },
        });
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      // The exclusion constraint caught a booking that raced past the check above.
      if (isExclusionViolation(err)) throw new ConflictException(NO_LONGER_FREE);
      throw err;
    }

    await this.audit.record(actor, 'create', 'appointments', row.id);

    const message = handoffMessage(locale, {
      patient: patient.fullName,
      doctor: doctor.fullName,
      date: clinicDateOf(row.startsAt, timeZone),
      // The message names the window the patient picked, not the slot the visit took (D-326).
      time: windowLabel(visitWindow ?? row, locale, timeZone),
      price: Number(row.finalPrice),
      offer: offer
        ? {
            title: locale === 'ar' ? offer.titleAr : offer.titleEn,
            ...(offer.discountPercent !== null
              ? { percent: offer.discountPercent }
              : { amount: offer.discountAmount ?? 0 }),
          }
        : undefined,
    });
    return {
      appointment: {
        id: row.id,
        kind: row.kind,
        queueNumber: row.queueNumber,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        window: visitWindow ? { startsAt: visitWindow.startsAt.toISOString(), endsAt: visitWindow.endsAt.toISOString() } : null,
        status: row.status,
        priceSnapshot: Number(row.priceSnapshot),
        offerDiscountPercent: offer?.discountPercent ?? null,
        finalPrice: Number(row.finalPrice),
        offer: offer ? offerSummary(offer) : null,
      },
      whatsappUrl: whatsappHandoffUrl({
        clinicNumber: this.config.get<string>('CLINIC_WHATSAPP_NUMBER'),
        message,
      }),
    };
  }

  private async loadBookableDoctor(
    clinicId: string,
    doctorId: string,
    kind: BookingKind = 'appointment',
  ) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id: doctorId, clinicId, user: { isActive: true } },
      select: {
        id: true,
        price: true,
        consultationPrice: true,
        slotMinutes: true,
        specialtyId: true,
        user: { select: { fullName: true } },
      },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found.');
    }
    if (doctor.price === null || doctor.slotMinutes === null) {
      throw new ConflictException(NOT_BOOKABLE);
    }
    if (kind === 'consultation' && doctor.consultationPrice === null) {
      throw new ConflictException(NO_CONSULTATION);
    }
    return {
      id: doctor.id,
      price: doctor.price,
      consultationPrice: doctor.consultationPrice,
      slotMinutes: doctor.slotMinutes,
      specialtyId: doctor.specialtyId,
      fullName: doctor.user.fullName,
    };
  }

  private async loadPatient(clinicId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId },
      select: {
        fullName: true,
        patientType: { select: { nameAr: true, nameEn: true, discountPercent: true } },
      },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    return patient;
  }

  /**
   * Offers running at `now`: starts_at <= now < ends_at and not removed (FR-O3). Biggest discount first, so the
   * first row is the one that applies (BR-15). `db` is the database or a transaction.
   * Only appointment offers count here: a lab or medicine offer never changes a doctor visit's price (D-233).
   */
  /**
   * The offer that applies to a booking. Offers are for doctor visits only (ziad, 24 Dec): a consultation never
   * gets one, so it is priced at the consultation price.
   */
  private async visitOffer(
    db: Pick<PrismaService, 'offer'>,
    clinicId: string,
    now: Date,
    specialtyId: string | null,
    kind: BookingKind,
  ): Promise<ActiveOffer | null> {
    if (kind !== 'appointment') {
      return null;
    }
    return pickBiggestOffer(await this.activeOffers(db, clinicId, now, specialtyId));
  }

  /**
   * The doctor visit offers that apply to this doctor. An offer applies only to the specialization of its offer type,
   * so a dentist never gets a discount that was made for internal medicine. Offers made before offer types have no
   * type and still apply to every doctor visit.
   */
  private async activeOffers(
    db: Pick<PrismaService, 'offer'>,
    clinicId: string,
    now: Date,
    specialtyId: string | null,
  ): Promise<ActiveOffer[]> {
    const rows = await db.offer.findMany({
      where: {
        clinicId,
        targetType: 'appointment',
        OR: [{ offerTypeId: null }, ...(specialtyId ? [{ offerType: { specialtyId } }] : [])],
        removedAt: null,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      select: { id: true, titleAr: true, titleEn: true, discountPercent: true, discountAmount: true, endsAt: true },
      orderBy: [{ discountPercent: { sort: 'desc', nulls: 'last' } }, { endsAt: 'asc' }],
    });
    // Only doctor visit offers are read here. Each has a percent or a fixed amount, never both (general offers have a price).
    return rows.map((row) => ({
      ...row,
      discountPercent: row.discountPercent ? Number(row.discountPercent.toString()) : null,
      discountAmount: row.discountAmount ? Number(row.discountAmount.toString()) : null,
    }));
  }

  private async clinicTimeZone(clinicId: string): Promise<string> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return clinic.timezone;
  }
}

/** The offer as a patient sees it (price preview, booking). */
function offerSummary(offer: ActiveOffer) {
  return {
    id: offer.id,
    titleAr: offer.titleAr,
    titleEn: offer.titleEn,
    discountPercent: offer.discountPercent,
    discountAmount: offer.discountAmount,
  };
}
