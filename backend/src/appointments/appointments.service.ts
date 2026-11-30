import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { slotsForDay } from '../doctors/browse/availability.rules';
import { weekdayOf } from '../doctors/browse/availability.rules';
import { zonedTimeToUtc, nextDateString } from '../doctors/timezone';
import { clinicDateOf, handoffMessage, isExclusionViolation, assertLocale, whatsappHandoffUrl } from './booking.rules';
import { priceBreakdown } from './pricing';
import type { CreateAppointmentDto } from './dto/appointment.dto';

const NOT_BOOKABLE = 'This doctor is not taking bookings yet.';
const NO_LONGER_FREE = 'That time is no longer available. Please choose another.';

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients can book appointments.');
  }
}

/** Patient booking (card 2.4): price preview, booking with a snapshot price, and the WhatsApp handoff (D-157 to D-159). */
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  /** What the patient will pay, with their patient-type discount. Offers join in Phase 6. */
  async pricePreview(actor: AuthUser, doctorId: string) {
    requirePatient(actor);
    const doctor = await this.loadBookableDoctor(actor.clinicId, doctorId);
    const patient = await this.loadPatient(actor);
    const price = priceBreakdown({
      doctorPrice: Number(doctor.price),
      typeDiscountPercent: Number(patient.patientType.discountPercent),
    });
    return { doctorId, ...price };
  }

  async create(actor: AuthUser, dto: CreateAppointmentDto) {
    requirePatient(actor);
    const locale = assertLocale(dto.locale);
    const doctor = await this.loadBookableDoctor(actor.clinicId, dto.doctorId);
    const patient = await this.loadPatient(actor);
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const startsAt = new Date(dto.startsAt);
    const date = clinicDateOf(startsAt, timeZone);
    const complaint = dto.complaint.trim();

    let row: { id: string; startsAt: Date; endsAt: Date; status: string; finalPrice: unknown; priceSnapshot: unknown };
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

        // Re-check the slot now, under the lock: it must be one the doctor offers today (D-157).
        const free = slotsForDay({
          date,
          timeZone,
          windows,
          slotMinutes: doctor.slotMinutes,
          timeOff,
          busy,
          now: new Date(),
        });
        const slot = free.find((s) => s.startsAt.getTime() === startsAt.getTime());
        if (!slot) {
          throw new ConflictException(NO_LONGER_FREE);
        }

        const price = priceBreakdown({
          doctorPrice: Number(doctor.price),
          typeDiscountPercent: Number(patient.patientType.discountPercent),
        });
        return tx.appointment.create({
          data: {
            clinicId: actor.clinicId,
            patientId: actor.subjectId,
            doctorId: doctor.id,
            startsAt: slot.startsAt,
            endsAt: slot.endsAt,
            status: 'pending',
            complaint,
            priceSnapshot: price.doctorPrice,
            typeDiscountPercent: price.typeDiscountPercent,
            offerDiscountPercent: null,
            finalPrice: price.finalPrice,
          },
          select: { id: true, startsAt: true, endsAt: true, status: true, finalPrice: true, priceSnapshot: true },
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
      time: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(row.startsAt),
      price: Number(row.finalPrice),
    });
    return {
      appointment: {
        id: row.id,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        status: row.status,
        priceSnapshot: Number(row.priceSnapshot),
        finalPrice: Number(row.finalPrice),
      },
      whatsappUrl: whatsappHandoffUrl({ clinicNumber: this.config.get<string>('CLINIC_WHATSAPP_NUMBER'), message }),
    };
  }

  private async loadBookableDoctor(clinicId: string, doctorId: string) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id: doctorId, clinicId, user: { isActive: true } },
      select: { id: true, price: true, slotMinutes: true, user: { select: { fullName: true } } },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found.');
    }
    if (doctor.price === null || doctor.slotMinutes === null) {
      throw new ConflictException(NOT_BOOKABLE);
    }
    return {
      id: doctor.id,
      price: doctor.price,
      slotMinutes: doctor.slotMinutes,
      fullName: doctor.user.fullName,
    };
  }

  private async loadPatient(actor: AuthUser) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: actor.subjectId, clinicId: actor.clinicId },
      select: { fullName: true, patientType: { select: { discountPercent: true } } },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    return patient;
  }

  private async clinicTimeZone(clinicId: string): Promise<string> {
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return clinic.timezone;
  }
}
