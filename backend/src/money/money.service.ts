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
import { todayIn } from '../reports/report-window';
import { ConfirmDoctorPaycheckDto, RecordMoneyOutDto } from './money.dto';
import { reasonFor } from './money-out.rules';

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
   * Staff confirm a doctor's paycheck for a day. The amount is worked out again on the server from the saved
   * visit fees (card 14.2), never taken from the request. One paycheck per doctor per day (D-258).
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
          createdByUserId: actor.subjectId,
        },
        select: { id: true },
      });
      await this.audit.record(actor, 'create', 'money_entries', entry.id);
      return { id: entry.id, date, amount: row.total, visitCount: row.visitCount };
    } catch (err) {
      // The unique index on one paycheck per doctor per day (D-258) caught a save made at the same moment.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('This paycheck is already saved for that day.');
      }
      throw err;
    }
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
