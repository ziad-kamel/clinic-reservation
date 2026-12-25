import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { calculateValue, isLabFormula } from './lab-formulas';
import { normalizeEgyptianMobile } from '../auth/phone';
import { hashPassword } from '../auth/password';
import { snapshotOf, visitMoney } from '../reports/financial-report';
import {
  offerForTest,
  LAB_RESULT_FLAGS,
  labTotal,
  pageCount,
  pageRange,
  patientSearch,
  priceLabTest,
  uniqueTestIds,
  type LabGender,
  type LabOffer,
  type LabPriceLine,
} from './lab.rules';

const TESTS_NOT_AVAILABLE =
  'One or more of these tests is not available. Please refresh the list and try again.';
const ALREADY_PAID = 'This lab booking is already paid.';
const NOT_PAID_FOR_RESULTS = 'Record the payment before entering results.';
const RESULTS_LOCKED = 'These results are published and can no longer change.';
const CALCULATED_NOT_READY =
  'This value is worked out from other tests. Enter those tests first, then choose the flag.';
const CHRONIC_NOT_AVAILABLE = 'Choose the chronic diseases from the list.';
const TEST_FIELDS_FOR_BOOKING = {
  id: true,
  nameAr: true,
  nameEn: true,
  price: true,
  kind: true,
  formula: true,
  outsourced: true,
  normalRangeMale: true,
  normalRangeFemale: true,
} as const;

export type LabBookingSource = 'desk' | 'patient' | 'lab';

/** A calculated test of a booking and its value after a save; null when it cannot be worked out yet (card 12.10). */
type CalculatedValue = { itemId: string; value: string | null };

/** Locks one lab booking's row for the rest of the transaction (card 12.6). */
async function lockLabBooking(tx: Prisma.TransactionClient, bookingId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM lab_bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;
}

/**
 * Lab test booking (card 12.2, D-235, D-236) and the lab staff's booked-tests list (card 12.3).
 * The front desk books for a stored patient, and a patient books for themselves. A lab booking has no doctor and no
 * time slot, and it is saved at once. Gender is required at every lab booking and is kept on the patient (D-237).
 */
@Injectable()
export class LabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * The biggest lab offer that covers each of these tests right now, before any patient-type discount. Used by the
   * front desk's main tests drawer, which shows offer prices before a patient is chosen (card C fix, D-308).
   */
  async offerForEachTest(
    clinicId: string,
    now: Date,
    tests: { id: string; price: number }[],
  ): Promise<Map<string, LabOffer>> {
    const offers = await this.activeLabOffers(this.prisma, clinicId, now);
    const found = new Map<string, LabOffer>();
    for (const test of tests) {
      const offer = offerForTest(offers, test);
      if (offer) found.set(test.id, offer);
    }
    return found;
  }

  /** The tests the clinic runs now, for the booking screens. */
  async listTests(clinicId: string) {
    const rows = await this.prisma.labTest.findMany({
      where: { clinicId, active: true },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameAr: true, nameEn: true, price: true, outsourced: true },
    });
    return rows.map((row) => ({ ...row, price: Number(row.price) }));
  }

  /** The price of the tests for this patient, with the offer running now. Nothing is saved. */
  async preview(clinicId: string, patientId: string, testIds: string[]) {
    return this.quote(this.prisma, clinicId, patientId, testIds, new Date());
  }

  /** Books the tests. The offer and the patient type are read inside the transaction, as for visits (D-192). */
  async book(
    actor: AuthUser,
    patientId: string,
    testIds: string[],
    source: LabBookingSource,
    gender: LabGender,
    chronicDiseaseIds: string[] = [],
  ) {
    const now = new Date();
    const booking = await this.prisma.$transaction(async (tx) => {
      const quote = await this.quote(tx, actor.clinicId, patientId, testIds, now);
      const chronic = await this.chronicFor(tx, actor.clinicId, chronicDiseaseIds);
      // The gender given here is saved on the patient, and the booking keeps its own copy (D-237).
      await tx.patient.update({ where: { id: patientId }, data: { gender } });
      const created = await tx.labBooking.create({
        data: {
          clinicId: actor.clinicId,
          patientId,
          source,
          // Online bookings wait for the front desk to confirm them (card F, D-313). Desk and lab bookings are confirmed now.
          confirmedAt: source === 'patient' ? null : now,
          patientGender: gender,
          finalPrice: quote.total,
          items: {
            create: quote.lines.map((line) => ({
              labTestId: line.labTestId,
              nameAr: line.nameAr,
              nameEn: line.nameEn,
              priceSnapshot: line.priceSnapshot,
              typeDiscountPercent: line.typeDiscountPercent,
              offerId: line.offerId,
              offerDiscountPercent: line.offerDiscountPercent,
              finalPrice: line.finalPrice,
              kind: line.kind,
              formula: line.formula,
              outsourced: line.outsourced,
              normalRangeMale: line.normalRangeMale,
              normalRangeFemale: line.normalRangeFemale,
            })),
          },
        },
        select: { id: true, finalPrice: true, createdAt: true },
      });
      if (chronic.length > 0) {
        await tx.labBookingChronicDisease.createMany({
          data: chronic.map((disease) => ({
            clinicId: actor.clinicId,
            labBookingId: created.id,
            chronicDiseaseId: disease.id,
            nameAr: disease.nameAr,
            nameEn: disease.nameEn,
          })),
        });
      }
      return created;
    });
    await this.audit.record(actor, 'create', 'lab_bookings', booking.id);
    return { id: booking.id, finalPrice: Number(booking.finalPrice), createdAt: booking.createdAt };
  }

  /** The patient's own booking. Only a signed-in patient can book for themselves. */
  async bookForPatient(actor: AuthUser, testIds: string[], gender: LabGender) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can book lab tests for themselves.');
    }
    return this.book(actor, actor.subjectId, testIds, 'patient', gender);
  }

  async previewForPatient(actor: AuthUser, testIds: string[]) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can book lab tests for themselves.');
    }
    return this.preview(actor.clinicId, actor.subjectId, testIds);
  }

  /** The clinic's lab bookings, newest first, one page at a time (card 12.3). Lab role only. */
  async listBookings(clinicId: string, page?: number, pageSize?: number) {
    const range = pageRange(page, pageSize);
    const [rows, total] = await Promise.all([
      this.prisma.labBooking.findMany({
        where: { clinicId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: range.skip,
        take: range.take,
        select: {
          id: true,
          createdAt: true,
          source: true,
          patientGender: true,
          finalPrice: true,
          patient: { select: { fullName: true, phone: true } },
          _count: { select: { items: true } },
          payment: { select: { id: true } },
          publishedAt: true,
        },
      }),
      this.prisma.labBooking.count({ where: { clinicId } }),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        source: row.source,
        patientName: row.patient.fullName,
        patientPhone: row.patient.phone,
        patientGender: row.patientGender,
        testCount: row._count.items,
        finalPrice: Number(row.finalPrice),
        paid: row.payment !== null,
        published: row.publishedAt !== null,
      })),
      total,
      page: range.page,
      pageSize: range.pageSize,
      pageCount: pageCount(total, range.pageSize),
    };
  }

  /**
   * Lab test bookings a guest made from a lab offer card (D-353), newest first. They are not lab bookings yet: no
   * patient record, no payment and no results, so the lab shows them in their own list.
   */
  async guestOfferBookings(clinicId: string, limit = 50) {
    const rows = await this.prisma.offerBooking.findMany({
      where: { clinicId, labTests: { some: {} } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      select: {
        id: true,
        createdAt: true,
        fullName: true,
        phone: true,
        gender: true,
        priceSnapshot: true,
        offerTitleAr: true,
        offerTitleEn: true,
        labTests: {
          orderBy: { nameEn: 'asc' },
          select: { nameAr: true, nameEn: true, normalPrice: true, finalPrice: true },
        },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt,
        patientName: row.fullName,
        patientPhone: row.phone,
        patientGender: row.gender,
        offerTitleAr: row.offerTitleAr,
        offerTitleEn: row.offerTitleEn,
        finalPrice: Number(row.priceSnapshot),
        tests: row.labTests.map((test) => ({
          nameAr: test.nameAr,
          nameEn: test.nameEn,
          normalPrice: Number(test.normalPrice),
          finalPrice: Number(test.finalPrice),
        })),
      })),
    };
  }

  /** One booking with its tests and prices, as they were when it was booked (card 12.3). Lab role only. */
  async getBooking(clinicId: string, bookingId: string) {
    const row = await this.prisma.labBooking.findFirst({
      where: { id: bookingId, clinicId },
      select: {
        id: true,
        createdAt: true,
        source: true,
        patientGender: true,
        finalPrice: true,
        patient: { select: { fullName: true, phone: true } },
        payment: { select: { id: true } },
        publishedAt: true,
        chronicDiseases: {
          orderBy: { nameEn: 'asc' },
          select: { chronicDiseaseId: true, nameAr: true, nameEn: true },
        },
        items: {
          orderBy: { nameEn: 'asc' },
          select: {
            id: true,
            labTestId: true,
            nameAr: true,
            nameEn: true,
            priceSnapshot: true,
            typeDiscountPercent: true,
            offerDiscountPercent: true,
            finalPrice: true,
            kind: true,
            formula: true,
            outsourced: true,
            result: { select: { value: true, flag: true } },
          },
        },
      },
    });
    if (!row) {
      throw new NotFoundException('Lab booking not found.');
    }
    return {
      id: row.id,
      createdAt: row.createdAt,
      source: row.source,
      patient: {
        fullName: row.patient.fullName,
        phone: row.patient.phone,
        gender: row.patientGender,
      },
      finalPrice: Number(row.finalPrice),
      paid: row.payment !== null,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      chronicDiseases: row.chronicDiseases.map((disease) => ({
        id: disease.chronicDiseaseId,
        nameAr: disease.nameAr,
        nameEn: disease.nameEn,
      })),
      items: row.items.map((item) => ({
        itemId: item.id,
        value: item.result?.value ?? null,
        flag: item.result?.flag ?? null,
        labTestId: item.labTestId,
        nameAr: item.nameAr,
        nameEn: item.nameEn,
        priceSnapshot: Number(item.priceSnapshot),
        typeDiscountPercent: Number(item.typeDiscountPercent),
        offerDiscountPercent:
          item.offerDiscountPercent === null ? null : Number(item.offerDiscountPercent),
        finalPrice: Number(item.finalPrice),
        kind: item.kind,
        formula: item.formula,
        calculated: item.kind === 'calculated',
        outsourced: item.outsourced,
      })),
    };
  }

  /**
   * Records the full payment for a lab booking (card 12.5, D-240). Front desk and lab staff. One payment per booking,
   * always the full price, with no change (12 Dec 2026: the desk does not type an amount).
   */
  async recordPayment(actor: AuthUser, bookingId: string) {
    const booking = await this.prisma.labBooking.findFirst({
      where: { id: bookingId, clinicId: actor.clinicId },
      select: { id: true, finalPrice: true, payment: { select: { id: true } } },
    });
    if (!booking) {
      throw new NotFoundException('Lab booking not found.');
    }
    if (booking.payment !== null) {
      throw new ConflictException(ALREADY_PAID);
    }
    const price = Number(booking.finalPrice);
    try {
      const payment = await this.prisma.labPayment.create({
        data: {
          clinicId: actor.clinicId,
          labBookingId: booking.id,
          amountPaid: price,
          changeGiven: 0,
          recordedByUserId: actor.subjectId,
        },
        select: { id: true },
      });
      await this.audit.record(actor, 'create', 'lab_payments', payment.id);
      return { bookingId: booking.id, finalPrice: price, amountPaid: price, changeGiven: 0 };
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException(ALREADY_PAID);
      }
      throw err;
    }
  }

  /**
   * Saves the value of one test (card 12.6, D-245). Each value is saved on its own. Needs a paid booking (D-243),
   * and a published booking's results are locked. The booking row is locked while saving, so a publish cannot
   * slip in between the check and the save.
   */
  async saveResult(
    actor: AuthUser,
    bookingId: string,
    itemId: string,
    rawValue: string,
    flag: string,
  ) {
    if (!(LAB_RESULT_FLAGS as readonly string[]).includes(flag)) {
      throw new BadRequestException('Choose high, normal or low.');
    }
    const value = rawValue.trim();
    const saved = await this.prisma.$transaction(async (tx) => {
      let recomputed: CalculatedValue[] = [];
      await lockLabBooking(tx, bookingId);
      const booking = await tx.labBooking.findFirst({
        where: { id: bookingId, clinicId: actor.clinicId },
        select: {
          publishedAt: true,
          payment: { select: { id: true } },
          items: { select: { id: true, labTestId: true, kind: true, formula: true } },
        },
      });
      if (!booking) {
        throw new NotFoundException('Lab booking not found.');
      }
      const item = booking.items.find((row) => row.id === itemId);
      if (!item) {
        throw new NotFoundException('This test is not on the booking.');
      }
      if (booking.publishedAt) {
        throw new ConflictException(RESULTS_LOCKED);
      }
      if (!booking.payment) {
        throw new ConflictException(NOT_PAID_FOR_RESULTS);
      }
      const calculated = item.kind === 'calculated';
      if (!calculated && value.length === 0) {
        throw new BadRequestException('Enter a result value.');
      }
      let savedValue = value;
      if (calculated) {
        // A calculated value is worked out from the other tests, so only its flag is chosen (card 12.10).
        const computed = await this.calculatedValueFor(tx, actor.clinicId, bookingId, item.id);
        if (computed === null) {
          throw new ConflictException(CALCULATED_NOT_READY);
        }
        savedValue = computed;
      }
      const result = await tx.labResult.upsert({
        where: { labBookingItemId: itemId },
        create: {
          clinicId: actor.clinicId,
          labBookingItemId: itemId,
          value: savedValue,
          flag,
          enteredByUserId: actor.subjectId,
        },
        update: { value: savedValue, flag, enteredByUserId: actor.subjectId },
        select: { id: true, value: true, flag: true },
      });
      if (!calculated && booking.items.some((row) => row.kind === 'calculated')) {
        recomputed = await this.refreshCalculated(tx, actor, bookingId);
      }
      return { result, recomputed };
    });
    await this.audit.record(actor, 'update', 'lab_results', saved.result.id);
    // The calculated tests this save changed, so the screen can show them at once (card 12.10).
    return {
      itemId,
      value: saved.result.value,
      flag: saved.result.flag,
      calculated: saved.recomputed,
    };
  }

  /** The value a calculated test gets now from its source results, or null when one of them is missing. */
  private async calculatedValueFor(
    tx: Prisma.TransactionClient,
    clinicId: string,
    bookingId: string,
    itemId: string,
  ): Promise<string | null> {
    const items = await tx.labBookingItem.findMany({
      where: { bookingId },
      select: { id: true, labTestId: true, formula: true, result: { select: { value: true } } },
    });
    const item = items.find((row) => row.id === itemId);
    if (!item || !isLabFormula(item.formula)) return null;
    const inputs = await tx.labFormulaInput.findMany({
      where: { clinicId, calculatedTestId: item.labTestId },
      orderBy: { position: 'asc' },
      select: { sourceTestId: true },
    });
    const values = inputs.map((input) => {
      const source = items.find((row) => row.labTestId === input.sourceTestId);
      return source?.result?.value ?? null;
    });
    if (values.some((value) => value === null)) return null;
    return calculateValue(item.formula, values as string[]);
  }

  /**
   * Works out every calculated test of a booking again from its source results. A calculated test that cannot be
   * worked out yet has its value removed, so publishing still needs it filled in (card 12.10).
   */
  private async refreshCalculated(
    tx: Prisma.TransactionClient,
    actor: AuthUser,
    bookingId: string,
  ): Promise<CalculatedValue[]> {
    const items = await tx.labBookingItem.findMany({
      where: { bookingId },
      select: {
        id: true,
        labTestId: true,
        kind: true,
        formula: true,
        result: { select: { value: true } },
      },
    });
    const out: CalculatedValue[] = [];
    for (const item of items.filter((row) => row.kind === 'calculated')) {
      const computed = await this.calculatedValueFor(tx, actor.clinicId, bookingId, item.id);
      if (computed === null) {
        await tx.labResult.deleteMany({ where: { labBookingItemId: item.id } });
        out.push({ itemId: item.id, value: null });
        continue;
      }
      await tx.labResult.upsert({
        where: { labBookingItemId: item.id },
        create: {
          clinicId: actor.clinicId,
          labBookingItemId: item.id,
          value: computed,
          enteredByUserId: actor.subjectId,
        },
        update: { value: computed },
        select: { id: true },
      });
      out.push({ itemId: item.id, value: computed });
    }
    return out;
  }

  /**
   * Publishes a booking's results (card 12.6, D-245). Every test must have a value, and the booking must be paid.
   * Publishing sets the time once; a published booking's results can no longer change.
   */
  async publish(actor: AuthUser, bookingId: string) {
    const publishedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await lockLabBooking(tx, bookingId);
      const booking = await tx.labBooking.findFirst({
        where: { id: bookingId, clinicId: actor.clinicId },
        select: {
          publishedAt: true,
          payment: { select: { id: true } },
          items: { select: { result: { select: { id: true, flag: true } } } },
        },
      });
      if (!booking) {
        throw new NotFoundException('Lab booking not found.');
      }
      if (booking.publishedAt) {
        throw new ConflictException('These results are already published.');
      }
      if (!booking.payment) {
        throw new ConflictException(NOT_PAID_FOR_RESULTS);
      }
      if (booking.items.some((item) => item.result === null || item.result.flag === null)) {
        throw new ConflictException('Enter a value for every test before publishing.');
      }
      await tx.labBooking.update({
        where: { id: bookingId },
        data: { publishedAt, publishedByUserId: actor.subjectId },
      });
    });
    await this.audit.record(actor, 'update', 'lab_bookings', bookingId);
    return { id: bookingId, publishedAt: publishedAt.toISOString() };
  }

  /** The patient's published results, newest first. Unpublished results are never returned (D-245). */
  async resultsForPatient(actor: AuthUser) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can see their own lab results.');
    }
    const rows = await this.prisma.labBooking.findMany({
      where: { clinicId: actor.clinicId, patientId: actor.subjectId, publishedAt: { not: null } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        publishedAt: true,
        items: {
          orderBy: { nameEn: 'asc' },
          select: { nameAr: true, nameEn: true, result: { select: { value: true, flag: true } } },
        },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        tests: row.items.map((item) => ({
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          value: item.result?.value ?? '',
          flag: item.result?.flag ?? null,
        })),
      })),
    };
  }

  /**
   * The receipt for one lab booking (card 12.5, D-240): each test with its price and discounts, the total, and the
   * payment and change if it is paid. The figures come from the booking's snapshots, so they match the booking.
   */
  async receipt(clinicId: string, bookingId: string) {
    const row = await this.prisma.labBooking.findFirst({
      where: { id: bookingId, clinicId },
      select: {
        id: true,
        createdAt: true,
        finalPrice: true,
        patient: { select: { fullName: true, phone: true } },
        items: {
          orderBy: { nameEn: 'asc' },
          select: {
            nameAr: true,
            nameEn: true,
            priceSnapshot: true,
            typeDiscountPercent: true,
            offerDiscountPercent: true,
            finalPrice: true,
          },
        },
        payment: { select: { amountPaid: true, changeGiven: true, createdAt: true } },
      },
    });
    if (!row) {
      throw new NotFoundException('Lab booking not found.');
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { name: true, timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return {
      clinicName: clinic.name,
      timeZone: clinic.timezone,
      bookingId: row.id,
      createdAt: row.createdAt.toISOString(),
      patientName: row.patient.fullName,
      patientPhone: row.patient.phone,
      items: row.items.map((item) => {
        const money = visitMoney(snapshotOf(item));
        return {
          nameAr: item.nameAr,
          nameEn: item.nameEn,
          price: money.gross,
          typeDiscount: money.typeDiscount,
          offerDiscount: money.offerDiscount,
          finalPrice: Number(item.finalPrice),
        };
      }),
      finalPrice: Number(row.finalPrice),
      paid: row.payment !== null,
      amountPaid: row.payment ? Number(row.payment.amountPaid) : null,
      changeGiven: row.payment ? Number(row.payment.changeGiven) : null,
      paidAt: row.payment ? row.payment.createdAt.toISOString() : null,
    };
  }

  /** Patients of the clinic for the lab's booking form, at most 10 (card 12.4). Name or phone. */
  async searchPatients(clinicId: string, input: string) {
    const search = patientSearch(input);
    if (!search) return [];
    const where =
      search.by === 'phone'
        ? { clinicId, phone: { contains: search.digits } }
        : { clinicId, fullName: { contains: search.text, mode: 'insensitive' as const } };
    return this.prisma.patient.findMany({
      where,
      orderBy: { fullName: 'asc' },
      take: 10,
      select: { id: true, fullName: true, phone: true, gender: true },
    });
  }

  /**
   * Registers a new patient from the lab booking form (card 12.4). The rules match the front desk (card 10.7):
   * the phone number is the first password and the patient changes it on first sign-in.
   */
  async createPatient(actor: AuthUser, fullName: string, rawPhone: string) {
    const phone = normalizeEgyptianMobile(rawPhone);
    if (!phone) {
      throw new BadRequestException('Enter a valid Egyptian mobile number.');
    }
    const defaultType = await this.prisma.patientType.findFirst({
      where: { clinicId: actor.clinicId, code: 'normal' },
      select: { id: true },
    });
    if (!defaultType) {
      throw new NotFoundException('The default patient type is missing for this clinic.');
    }
    const taken = await this.prisma.patient.findUnique({
      where: { clinicId_phone: { clinicId: actor.clinicId, phone } },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('A patient with this phone number already exists.');
    }
    const local = `0${phone.slice(3)}`;
    const patient = await this.prisma.patient.create({
      data: {
        clinicId: actor.clinicId,
        patientTypeId: defaultType.id,
        phone,
        fullName: fullName.trim(),
        consentWhatsapp: false,
        passwordHash: await hashPassword(local),
        mustChangePassword: true,
      },
      select: { id: true, fullName: true, phone: true },
    });
    await this.audit.record(actor, 'create', 'patients', patient.id);
    return patient;
  }

  /** Prices the tests for a patient. `db` is the database or the transaction the booking runs in. */
  private async quote(
    db: Pick<PrismaService, 'patient' | 'labTest' | 'offer' | 'labPanelItem' | 'labFormulaInput'>,
    clinicId: string,
    patientId: string,
    testIds: string[],
    now: Date,
  ): Promise<{
    lines: (LabPriceLine & {
      kind: string;
      formula: string | null;
      outsourced: boolean;
      normalRangeMale: string | null;
      normalRangeFemale: string | null;
    })[];
    total: number;
    patientType: { nameAr: string; nameEn: string };
  }> {
    const ids = uniqueTestIds(testIds);
    if (ids.length === 0) {
      throw new BadRequestException(TESTS_NOT_AVAILABLE);
    }
    const patient = await db.patient.findFirst({
      where: { id: patientId, clinicId },
      select: { patientType: { select: { nameAr: true, nameEn: true, discountPercent: true } } },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    const selected = await db.labTest.findMany({
      where: { id: { in: ids }, clinicId, active: true },
      select: TEST_FIELDS_FOR_BOOKING,
    });
    if (selected.length !== ids.length) {
      throw new BadRequestException(TESTS_NOT_AVAILABLE);
    }
    // A panel brings its tests, and a calculated test brings the tests it takes values from (card 12.10).
    const panelIds = selected.filter((t) => t.kind === 'panel').map((t) => t.id);
    const calculatedIds = selected.filter((t) => t.kind === 'calculated').map((t) => t.id);
    const members = panelIds.length
      ? await db.labPanelItem.findMany({
          where: { clinicId, panelId: { in: panelIds } },
          select: { testId: true },
        })
      : [];
    const inputs = calculatedIds.length
      ? await db.labFormulaInput.findMany({
          where: { clinicId, calculatedTestId: { in: calculatedIds } },
          select: { sourceTestId: true },
        })
      : [];
    // A source test is priced like any test. A panel's test is booked with the panel at no charge.
    const sourceIds = uniqueTestIds(inputs.map((row) => row.sourceTestId)).filter(
      (id) => !ids.includes(id),
    );
    const memberIds = uniqueTestIds(members.map((row) => row.testId)).filter(
      (id) => !ids.includes(id) && !sourceIds.includes(id),
    );
    const extraIds = [...sourceIds, ...memberIds];
    const extra = extraIds.length
      ? await db.labTest.findMany({
          where: { id: { in: extraIds }, clinicId, active: true },
          select: TEST_FIELDS_FOR_BOOKING,
        })
      : [];
    // A calculated test cannot be booked without the tests it takes values from.
    if (sourceIds.some((id) => !extra.some((test) => test.id === id))) {
      throw new BadRequestException(TESTS_NOT_AVAILABLE);
    }
    const offers = await this.activeLabOffers(db, clinicId, now);
    const typeDiscount = Number(patient.patientType.discountPercent);
    const byId = new Map([...selected, ...extra].map((test) => [test.id, test]));
    const priced = (id: string, charged: boolean) => {
      const test = byId.get(id)!;
      const price = charged ? Number(test.price) : 0;
      // The offer that covers this test (card 12.13, D-350). A test with no charge takes a percent offer only, so a
      // typed price never charges a free panel test (D-347).
      const pool = charged ? offers : offers.filter((offer) => offer.pricing !== 'price');
      const line = priceLabTest(
        {
          id: test.id,
          nameAr: test.nameAr,
          nameEn: test.nameEn,
          price,
        },
        typeDiscount,
        offerForTest(pool, { id, price }),
      );
      return {
        ...line,
        kind: test.kind,
        formula: test.formula,
        outsourced: test.outsourced,
        normalRangeMale: test.normalRangeMale,
        normalRangeFemale: test.normalRangeFemale,
      };
    };
    const lines = [
      ...ids.map((id) => priced(id, true)),
      ...sourceIds.map((id) => priced(id, true)),
      ...memberIds.filter((id) => byId.has(id)).map((id) => priced(id, false)),
    ];
    return {
      lines,
      total: labTotal(lines),
      patientType: { nameAr: patient.patientType.nameAr, nameEn: patient.patientType.nameEn },
    };
  }

  /** The chronic diseases picked for a booking. Each must be on the clinic's active list (card 12.12). */
  private async chronicFor(
    db: Pick<PrismaService, 'labChronicDisease'>,
    clinicId: string,
    ids: string[],
  ): Promise<{ id: string; nameAr: string; nameEn: string }[]> {
    const unique = uniqueTestIds(ids);
    if (unique.length === 0) return [];
    const rows = await db.labChronicDisease.findMany({
      where: { id: { in: unique }, clinicId, active: true },
      select: { id: true, nameAr: true, nameEn: true },
    });
    if (rows.length !== unique.length) {
      throw new BadRequestException(CHRONIC_NOT_AVAILABLE);
    }
    return rows;
  }

  /** Lab offers running at `now`, biggest discount first. Visit offers never apply here (D-233). */
  private async activeLabOffers(
    db: Pick<PrismaService, 'offer'>,
    clinicId: string,
    now: Date,
  ): Promise<LabOffer[]> {
    const rows = await db.offer.findMany({
      where: {
        clinicId,
        targetType: 'lab_test',
        removedAt: null,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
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
      orderBy: [{ discountPercent: 'desc' }, { endsAt: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      titleAr: row.titleAr,
      titleEn: row.titleEn,
      endsAt: row.endsAt,
      discountPercent: Number(row.discountPercent?.toString() ?? 0),
      allLabTests: row.allLabTests,
      labTestIds: row.labTests.map((link) => link.labTestId),
      pricing: row.labPricing === 'price' ? 'price' : 'percent',
      testPrices: Object.fromEntries(
        row.labTests
          .filter((link) => link.price !== null)
          .map((link) => [link.labTestId, Number(link.price?.toString())]),
      ),
    }));
  }
}
