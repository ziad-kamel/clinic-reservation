import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../doctors/timezone';
import { LAB_GENDERS } from '../lab/lab.rules';
import type { LabOffer } from '../lab/lab.rules';
import { checkOfferBookingInput, isOfferBookable } from '../offers/offer-booking.rules';
import { labTestsOfOffer } from '../offers/lab-offer-tests';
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

  /**
   * A guest books a lab offer from the offer card (D-353): the name, phone and gender they type. The offer's main tests
   * it covers are kept with their prices. The booking shows on the staff Other bookings page; it is not a lab booking,
   * so the front desk books the tests in the lab system.
   */
  async bookLabAsGuest(
    clinicId: string,
    offerId: string,
    fields: { fullName?: unknown; phone?: unknown; gender?: unknown },
    now = new Date(),
  ) {
    const check = checkOfferBookingInput(fields);
    if (!check.ok) throw new BadRequestException(check.reason);
    if (typeof fields.gender !== 'string' || !(LAB_GENDERS as readonly string[]).includes(fields.gender)) {
      throw new BadRequestException('Choose male or female.');
    }
    const offer = await this.prisma.offer.findFirst({
      where: { id: offerId, clinicId, targetType: 'lab_test' },
      select: { id: true, titleAr: true, titleEn: true },
    });
    if (!offer) throw new NotFoundException('Offer not found.');
    const tests = await this.runningLabTests(clinicId, offerId, now);
    if (tests.length === 0) {
      throw new ConflictException('This offer cannot be booked right now.');
    }
    // The total is worked in cents, so it never drifts from the sum of the test prices.
    const total = tests.reduce((cents, test) => cents + Math.round(test.finalPrice * 100), 0) / 100;
    const row = await this.prisma.offerBooking.create({
      data: {
        clinicId,
        offerId: offer.id,
        patientId: null,
        fullName: check.value.fullName,
        phone: check.value.phone,
        gender: fields.gender,
        offerTitleAr: offer.titleAr,
        offerTitleEn: offer.titleEn,
        priceSnapshot: total,
        labTests: {
          create: tests.map((test) => ({
            clinicId,
            labTestId: test.id,
            nameAr: test.nameAr,
            nameEn: test.nameEn,
            normalPrice: test.price,
            finalPrice: test.finalPrice,
          })),
        },
      },
      select: { id: true, offerTitleAr: true, offerTitleEn: true },
    });
    return {
      id: row.id,
      offerTitleAr: row.offerTitleAr,
      offerTitleEn: row.offerTitleEn,
      price: total,
      finalPrice: total,
    };
  }

  /** The main lab tests a running lab offer covers now, with the price after the offer. Empty when it is not running. */
  private async runningLabTests(clinicId: string, offerId: string, now: Date) {
    const rows = await this.prisma.offer.findMany({
      where: { clinicId, targetType: 'lab_test', removedAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
      select: {
        id: true,
        titleAr: true,
        titleEn: true,
        discountPercent: true,
        endsAt: true,
        allLabTests: true,
        labPricing: true,
        labTests: { select: { labTestId: true, price: true } },
      },
    });
    const labOffers: LabOffer[] = rows.map((row) => ({
      id: row.id,
      titleAr: row.titleAr,
      titleEn: row.titleEn,
      endsAt: row.endsAt,
      discountPercent: row.discountPercent === null ? 0 : Number(row.discountPercent.toString()),
      allLabTests: row.allLabTests,
      labTestIds: row.labTests.map((link) => link.labTestId),
      pricing: row.labPricing === 'price' ? 'price' : 'percent',
      testPrices: Object.fromEntries(
        row.labTests
          .filter((link) => link.price !== null)
          .map((link) => [link.labTestId, Number(link.price?.toString())]),
      ),
    }));
    const mainTests = (
      await this.prisma.labTest.findMany({
        where: { clinicId, active: true, isMain: true },
        select: { id: true, nameAr: true, nameEn: true, price: true },
      })
    ).map((test) => ({ ...test, price: Number(test.price.toString()) }));
    return labTestsOfOffer(offerId, labOffers, mainTests);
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
        // Lab offer bookings are on the lab page, not here (D-353). This page is for general offers (D-333).
        labTests: { none: {} },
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
        gender: true,
        labTests: { select: { nameAr: true, nameEn: true, normalPrice: true, finalPrice: true } },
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
        gender: row.gender,
        labTests: row.labTests.map((test) => ({
          nameAr: test.nameAr,
          nameEn: test.nameEn,
          normalPrice: Number(test.normalPrice.toString()),
          finalPrice: Number(test.finalPrice.toString()),
        })),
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
