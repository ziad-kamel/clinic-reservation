import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { rangeWindow, todayIn } from '../reports/report-window';
import { centsToMoney, feeToCents } from '../paychecks/paychecks.rules';
import { totalsPerType } from './manager-money.rules';
import type { MoneyOutEntriesQueryDto, MoneyRangeQueryDto } from './manager-money.dto';

/** Entries listed in the drill-down table at most. The totals always cover the whole range. */
export const MAX_LISTED_ENTRIES = 500;

/**
 * The manager's money pages (card 14.6): doctor paychecks in a range, money out totals per type, and the
 * money out entries of one type. Read only. Amounts are kept in piastres and shown with two places.
 */
@Injectable()
export class ManagerMoneyService {
  constructor(private readonly prisma: PrismaService) {}

  async paychecks(actor: AuthUser, query: MoneyRangeQueryDto) {
    const range = await this.range(actor, query);
    const rows = await this.prisma.moneyEntry.findMany({
      where: { clinicId: actor.clinicId, category: 'doctor_paycheck', entryDate: range.entryDate },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        entryDate: true,
        amount: true,
        visitCount: true,
        appointmentVisits: true,
        consultationVisits: true,
        relatedUserId: true,
        isLocked: true,
        lockedAt: true,
      },
    });
    const names = await this.namesOf(
      actor.clinicId,
      rows.map((row) => row.relatedUserId ?? ''),
    );
    const totalCents = rows.reduce((cents, row) => cents + feeToCents(row.amount.toFixed(2)), 0);

    return {
      timeZone: range.timeZone,
      from: range.from,
      to: range.to,
      totalAmount: centsToMoney(totalCents),
      paychecks: rows.map((row) => ({
        id: row.id,
        date: row.entryDate.toISOString().slice(0, 10),
        doctorName: names.get(row.relatedUserId ?? '') ?? '—',
        visitCount: row.visitCount ?? 0,
        appointmentVisits: row.appointmentVisits,
        consultationVisits: row.consultationVisits,
        amount: row.amount.toFixed(2),
        isLocked: row.isLocked,
        lockedAt: row.lockedAt?.toISOString() ?? null,
      })),
    };
  }

  async totals(actor: AuthUser, query: MoneyRangeQueryDto) {
    const range = await this.range(actor, query);
    const entries = await this.prisma.moneyEntry.findMany({
      where: { clinicId: actor.clinicId, direction: 'out', entryDate: range.entryDate },
      select: { category: true, amount: true },
    });
    const { rows, total } = totalsPerType(
      entries.map((e) => ({ category: e.category, amount: e.amount.toFixed(2) })),
    );
    return { timeZone: range.timeZone, from: range.from, to: range.to, total, types: rows };
  }

  async entries(actor: AuthUser, query: MoneyOutEntriesQueryDto) {
    const range = await this.range(actor, query);
    const where = {
      clinicId: actor.clinicId,
      direction: 'out',
      entryDate: range.entryDate,
      ...(query.category ? { category: query.category } : {}),
    };
    const [count, rows] = await Promise.all([
      this.prisma.moneyEntry.count({ where }),
      this.prisma.moneyEntry.findMany({
        where,
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        take: MAX_LISTED_ENTRIES,
        select: {
          id: true,
          entryDate: true,
          category: true,
          amount: true,
          reason: true,
          createdByUserId: true,
        },
      }),
    ]);
    const names = await this.namesOf(
      actor.clinicId,
      rows.map((row) => row.createdByUserId),
    );
    const totalCents = rows.reduce((cents, row) => cents + feeToCents(row.amount.toFixed(2)), 0);

    return {
      timeZone: range.timeZone,
      from: range.from,
      to: range.to,
      category: query.category ?? null,
      count,
      listed: rows.length,
      truncated: count > rows.length,
      listedTotal: centsToMoney(totalCents),
      entries: rows.map((row) => ({
        id: row.id,
        date: row.entryDate.toISOString().slice(0, 10),
        category: row.category,
        who: names.get(row.createdByUserId) ?? '—',
        reason: row.reason,
        amount: row.amount.toFixed(2),
      })),
    };
  }

  /** The clinic-day range as dates on money entries. Missing ends mean today. */
  private async range(actor: AuthUser, query: MoneyRangeQueryDto) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    const today = todayIn(clinic.timezone);
    const from = query.from ?? query.to ?? today;
    const to = query.to ?? query.from ?? today;
    const window = rangeWindow(from, to, clinic.timezone);
    return {
      timeZone: clinic.timezone,
      from,
      to,
      entryDate: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
      days: window.days,
    };
  }

  /** Full names of the users with these ids in this clinic. */
  private async namesOf(clinicId: string, ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id) => id !== ''))];
    if (unique.length === 0) {
      return new Map();
    }
    const users = await this.prisma.user.findMany({
      where: { clinicId, id: { in: unique } },
      select: { id: true, fullName: true },
    });
    return new Map(users.map((user) => [user.id, user.fullName]));
  }
}
