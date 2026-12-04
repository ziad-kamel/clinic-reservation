import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  biggestLabOffer,
  labTotal,
  priceLabTest,
  uniqueTestIds,
  type LabOffer,
  type LabPriceLine,
} from './lab.rules';

const TESTS_NOT_AVAILABLE =
  'One or more of these tests is not available. Please refresh the list and try again.';

export type LabBookingSource = 'desk' | 'patient';

/**
 * Lab test booking (card 12.2, D-235, D-236). The front desk books for a stored patient, and a patient books
 * for themselves. A lab booking has no doctor and no time slot. It is saved at once.
 */
@Injectable()
export class LabService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The tests the clinic runs now, for the booking screens. */
  async listTests(clinicId: string) {
    const rows = await this.prisma.labTest.findMany({
      where: { clinicId, active: true },
      orderBy: { nameEn: 'asc' },
      select: { id: true, nameAr: true, nameEn: true, price: true },
    });
    return rows.map((row) => ({ ...row, price: Number(row.price) }));
  }

  /** The price of the tests for this patient, with the offer running now. Nothing is saved. */
  async preview(clinicId: string, patientId: string, testIds: string[]) {
    return this.quote(this.prisma, clinicId, patientId, testIds, new Date());
  }

  /** Books the tests. The offer and the patient type are read inside the transaction, as for visits (D-192). */
  async book(actor: AuthUser, patientId: string, testIds: string[], source: LabBookingSource) {
    const now = new Date();
    const booking = await this.prisma.$transaction(async (tx) => {
      const quote = await this.quote(tx, actor.clinicId, patientId, testIds, now);
      return tx.labBooking.create({
        data: {
          clinicId: actor.clinicId,
          patientId,
          source,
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
            })),
          },
        },
        select: { id: true, finalPrice: true, createdAt: true },
      });
    });
    await this.audit.record(actor, 'create', 'lab_bookings', booking.id);
    return { id: booking.id, finalPrice: Number(booking.finalPrice), createdAt: booking.createdAt };
  }

  /** The patient's own booking. Only a signed-in patient can book for themselves. */
  bookForPatient(actor: AuthUser, testIds: string[]) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can book lab tests for themselves.');
    }
    return this.book(actor, actor.subjectId, testIds, 'patient');
  }

  previewForPatient(actor: AuthUser, testIds: string[]) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can book lab tests for themselves.');
    }
    return this.preview(actor.clinicId, actor.subjectId, testIds);
  }

  /** Prices the tests for a patient. `db` is the database or the transaction the booking runs in. */
  private async quote(
    db: Pick<PrismaService, 'patient' | 'labTest' | 'offer'>,
    clinicId: string,
    patientId: string,
    testIds: string[],
    now: Date,
  ): Promise<{
    lines: LabPriceLine[];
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
    const tests = await db.labTest.findMany({
      where: { id: { in: ids }, clinicId, active: true },
      select: { id: true, nameAr: true, nameEn: true, price: true },
    });
    if (tests.length !== ids.length) {
      throw new BadRequestException(TESTS_NOT_AVAILABLE);
    }
    const offers = await this.activeLabOffers(db, clinicId, now);
    const offer: LabOffer | null = biggestLabOffer(offers);
    const typeDiscount = Number(patient.patientType.discountPercent);
    const byId = new Map(tests.map((t) => [t.id, t]));
    const lines = ids.map((id) => {
      const test = byId.get(id)!;
      return priceLabTest(
        { id: test.id, nameAr: test.nameAr, nameEn: test.nameEn, price: Number(test.price) },
        typeDiscount,
        offer,
      );
    });
    return {
      lines,
      total: labTotal(lines),
      patientType: { nameAr: patient.patientType.nameAr, nameEn: patient.patientType.nameEn },
    };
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
      select: { id: true, titleAr: true, titleEn: true, discountPercent: true, endsAt: true },
      orderBy: [{ discountPercent: 'desc' }, { endsAt: 'asc' }],
    });
    return rows.map((row) => ({ ...row, discountPercent: Number(row.discountPercent.toString()) }));
  }
}
