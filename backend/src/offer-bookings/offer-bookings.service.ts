import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../doctors/timezone';
import { checkOfferBookingInput, isOfferBookable } from '../offers/offer-booking.rules';
import { PrismaService } from '../prisma/prisma.service';

const OFFER_SELECT = {
  id: true,
  targetType: true,
  removedAt: true,
  startsAt: true,
  endsAt: true,
  titleAr: true,
  titleEn: true,
  price: true,
  offerType: { select: { bookNow: true } },
} as const;

/**
 * Booking a general offer (card 3, 24 Dec). A signed-in patient books with the name and phone on their account. A
 * guest types them in. Staff see the bookings of general offers on the Other bookings page.
 */
@Injectable()
export class OfferBookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A signed-in patient books a general offer. The name and phone come from the account. */
  async bookForPatient(actor: AuthUser, offerId: string, now = new Date()) {
    if (actor.subjectType !== 'patient') {
      throw new BadRequestException('Only a patient can book this way.');
    }
    const patient = await this.prisma.patient.findFirst({
      where: { id: actor.subjectId, clinicId: actor.clinicId },
      select: { id: true, fullName: true, phone: true },
    });
    if (!patient) throw new NotFoundException('Patient not found.');
    return this.book(actor.clinicId, offerId, { patientId: patient.id, fullName: patient.fullName, phone: patient.phone }, now);
  }

  /** A guest books a general offer with the name and phone they typed. */
  async bookAsGuest(clinicId: string, offerId: string, fields: { fullName?: unknown; phone?: unknown }, now = new Date()) {
    const check = checkOfferBookingInput(fields);
    if (!check.ok) throw new BadRequestException(check.reason);
    return this.book(clinicId, offerId, { patientId: null, ...check.value }, now);
  }

  /** The name and phone on a signed-in patient's account, to fill the booking popup. */
  async profileForPatient(actor: AuthUser) {
    if (actor.subjectType !== 'patient') {
      throw new BadRequestException('Only a patient can read this.');
    }
    const patient = await this.prisma.patient.findFirst({
      where: { id: actor.subjectId, clinicId: actor.clinicId },
      select: { fullName: true, phone: true },
    });
    if (!patient) throw new NotFoundException('Patient not found.');
    return { fullName: patient.fullName, phone: patient.phone };
  }

  /** The general offer bookings made on one clinic day (YYYY-MM-DD in the clinic time zone), newest first. */
  async listForDay(clinicId: string, date: string) {
    if (!isValidDateString(date)) throw new BadRequestException('date must be YYYY-MM-DD');
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } });
    if (!clinic) throw new NotFoundException('Clinic not found.');
    const timeZone = clinic.timezone;
    const rows = await this.prisma.offerBooking.findMany({
      where: {
        clinicId,
        createdAt: {
          gte: zonedTimeToUtc(date, 0, timeZone),
          lt: zonedTimeToUtc(nextDateString(date), 0, timeZone),
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        createdAt: true,
        fullName: true,
        phone: true,
        patientId: true,
        offerTitleAr: true,
        offerTitleEn: true,
        priceSnapshot: true,
        // The description is the offer's current one, read from the offer it was booked on.
        offer: { select: { descriptionAr: true, descriptionEn: true } },
      },
    });
    return {
      timeZone,
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        fullName: row.fullName,
        phone: row.phone,
        signedIn: row.patientId !== null,
        offerTitleAr: row.offerTitleAr,
        offerTitleEn: row.offerTitleEn,
        offerDescriptionAr: row.offer.descriptionAr,
        offerDescriptionEn: row.offer.descriptionEn,
        price: Number(row.priceSnapshot.toString()),
      })),
    };
  }

  private async book(
    clinicId: string,
    offerId: string,
    who: { patientId: string | null; fullName: string; phone: string },
    now: Date,
  ) {
    const offer = await this.prisma.offer.findFirst({
      where: { id: offerId, clinicId },
      select: OFFER_SELECT,
    });
    if (!offer) throw new NotFoundException('Offer not found.');
    if (!isOfferBookable(offer, now) || offer.price === null) {
      throw new ConflictException('This offer cannot be booked right now.');
    }
    const row = await this.prisma.offerBooking.create({
      data: {
        clinicId,
        offerId: offer.id,
        patientId: who.patientId,
        fullName: who.fullName,
        phone: who.phone,
        offerTitleAr: offer.titleAr,
        offerTitleEn: offer.titleEn,
        priceSnapshot: offer.price,
      },
      select: { id: true, priceSnapshot: true, offerTitleAr: true, offerTitleEn: true },
    });
    return {
      id: row.id,
      offerTitleAr: row.offerTitleAr,
      offerTitleEn: row.offerTitleEn,
      price: Number(row.priceSnapshot.toString()),
    };
  }
}
