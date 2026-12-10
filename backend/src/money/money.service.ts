import {
  ConflictException,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import type { AuthUser } from '../auth/auth.types';
import { AuditService } from '../audit/audit.service';
import { PaychecksService } from '../paychecks/paychecks.service';
import { PrismaService } from '../prisma/prisma.service';
import { rangeWindow, todayIn } from '../reports/report-window';
import { cashPosition } from './cash-position.rules';
import { ConfirmDoctorPaycheckDto, RecordMoneyInDto, RecordMoneyOutDto } from './money.dto';
import { reasonFor } from './money-out.rules';
import { paidPaycheckLock } from './paycheck-lock.rules';

/**
 * Money out typed at the front desk, and confirmed doctor paychecks (card 14.3, D-260).
 * Every entry is one row in money_entries with the staff member who logged it (D-256) and is audited.
 */
@Injectable()
export class MoneyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paychecks: PaychecksService,
    private readonly audit: AuditService,
  ) {}

  async recordMoneyOut(actor: AuthUser, dto: RecordMoneyOutDto) {
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const day = todayIn(timeZone);
    let reason: string | null;
    try {
      reason = reasonFor(dto.category, dto.reason);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    const entry = await this.prisma.moneyEntry.create({
      data: {
        clinicId: actor.clinicId,
        direction: 'out',
        category: dto.category,
        entryDate: new Date(`${day}T00:00:00Z`),
        amount: dto.amount,
        reason,
        createdByUserId: actor.subjectId,
      },
      select: { id: true },
    });
    await this.audit.record(actor, 'create', 'money_entries', entry.id);
    return { id: entry.id, date: day };
  }

  /**
   * Staff pay a doctor's paycheck for a day. The amount is worked out again on the server from the saved
   * visit fees (card 14.2), never taken from the request. One paycheck per doctor per day (D-258). Paying it
   * locks it (card 14.7, D-265), so a second payment for the same doctor and day is refused.
   */
  async confirmDoctorPaycheck(actor: AuthUser, dto: ConfirmDoctorPaycheckDto) {
    const { date, doctors } = await this.paychecks.forDay(actor.clinicId, dto.date);
    const row = doctors.find((doctor) => doctor.doctorUserId === dto.doctorUserId);
    if (!row) {
      throw new NotFoundException('This doctor has no completed visits on that day.');
    }
    if (row.savedPaycheck) {
      throw new ConflictException('This paycheck is already saved for that day.');
    }
    if (row.missingFeeCount > 0) {
      throw new BadRequestException(
        'A visit of this doctor has no saved fee, so the paycheck cannot be confirmed.',
      );
    }
    if (row.visitCount === 0) {
      throw new BadRequestException('There are no completed visits to pay on that day.');
    }

    try {
      const entry = await this.prisma.moneyEntry.create({
        data: {
          clinicId: actor.clinicId,
          direction: 'out',
          category: 'doctor_paycheck',
          entryDate: new Date(`${date}T00:00:00Z`),
          amount: row.total,
          relatedUserId: row.doctorUserId,
          visitCount: row.visitCount,
          appointmentVisits: row.appointmentCount,
          consultationVisits: row.consultationCount,
          createdByUserId: actor.subjectId,
          // Paying the paycheck locks it, so it cannot be changed or paid again (card 14.7).
          ...paidPaycheckLock(actor.subjectId, new Date()),
        },
        select: { id: true },
      });
      await this.audit.record(actor, 'create', 'money_entries', entry.id);
      return { id: entry.id, date, amount: row.total, visitCount: row.visitCount, isLocked: true };
    } catch (err) {
      // The unique index on one paycheck per doctor per day (D-258) caught a save made at the same moment.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('This paycheck is already saved for that day.');
      }
      throw err;
    }
  }

  /** Other income typed in by staff (card 14.4). Patient and lab payments are already recorded at the desk. */
  async recordMoneyIn(actor: AuthUser, dto: RecordMoneyInDto) {
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const day = todayIn(timeZone);
    const reason = dto.reason.trim();
    if (reason === '') {
      throw new BadRequestException('Say where the money came from.');
    }

    const entry = await this.prisma.moneyEntry.create({
      data: {
        clinicId: actor.clinicId,
        direction: 'in',
        category: 'other_income',
        entryDate: new Date(`${day}T00:00:00Z`),
        amount: dto.amount,
        reason,
        createdByUserId: actor.subjectId,
      },
      select: { id: true },
    });
    await this.audit.record(actor, 'create', 'money_entries', entry.id);
    return { id: entry.id, date: day };
  }

  /**
   * The cash position of one clinic day (card 14.4, D-261): money in from patient and lab payments and other
   * income, money out from the change handed back and every money out entry. Payments are counted on the day
   * they were recorded, as the home page does; money entries on their clinic day.
   */
  async cashPosition(actor: AuthUser, date?: string) {
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const day = date ?? todayIn(timeZone);
    const window = rangeWindow(day, day, timeZone);

    const [payments, labPayments, entries] = await Promise.all([
      this.prisma.payment.findMany({
        where: {
          clinicId: actor.clinicId,
          createdAt: { gte: window.startsAt, lt: window.endsBefore },
        },
        select: { amountPaid: true, changeGiven: true },
      }),
      this.prisma.labPayment.findMany({
        where: {
          clinicId: actor.clinicId,
          createdAt: { gte: window.startsAt, lt: window.endsBefore },
        },
        select: { amountPaid: true, changeGiven: true },
      }),
      this.prisma.moneyEntry.findMany({
        where: { clinicId: actor.clinicId, entryDate: new Date(`${day}T00:00:00Z`) },
        select: { direction: true, category: true, amount: true },
      }),
    ]);

    const position = cashPosition(
      payments.map((p) => ({
        amountPaid: p.amountPaid.toFixed(2),
        changeGiven: p.changeGiven.toFixed(2),
      })),
      labPayments.map((p) => ({
        amountPaid: p.amountPaid.toFixed(2),
        changeGiven: p.changeGiven.toFixed(2),
      })),
      entries.map((e) => ({
        direction: e.direction as 'in' | 'out',
        category: e.category,
        amount: e.amount.toFixed(2),
      })),
    );
    return { timeZone, date: day, ...position };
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
