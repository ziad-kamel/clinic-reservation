import { paymentBlock } from './payment.rules';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { nextDateString, isValidDateString, sameClinicDay, zonedTimeToUtc } from '../doctors/timezone';
import { staffActionBlock, targetStatusOf, type StaffAction } from './staff-appointment.rules';
import { priceBreakdown } from '../appointments/pricing';

/** Fields the desk may see. The complaint and anything clinical are never selected (FR-S5). */
const DESK_SELECT = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  kind: true,
  queueNumber: true,
  priceSnapshot: true,
  typeDiscountPercent: true,
  offerDiscountPercent: true,
  finalPrice: true,
  payment: { select: { id: true } },
  doctor: { select: { id: true, user: { select: { fullName: true } } } },
  patient: { select: { id: true, fullName: true, phone: true } },
} as const;

type DeskRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  kind: string;
  queueNumber: number | null;
  priceSnapshot: unknown;
  typeDiscountPercent: unknown;
  offerDiscountPercent: unknown;
  finalPrice: unknown;
  payment: { id: string } | null;
  doctor: { id: string; user: { fullName: string } };
  patient: { id: string; fullName: string; phone: string };
};

/** The staff desk: the day's bookings, and confirm, cancel and no-show (card 3.1). */
@Injectable()
export class StaffAppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, filter: { date?: string; status?: string }, now = new Date()) {
    if (filter.date !== undefined && !isValidDateString(filter.date)) {
      throw new BadRequestException('Date must be a real calendar day, as YYYY-MM-DD.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const range =
      filter.date === undefined
        ? undefined
        : {
            gte: zonedTimeToUtc(filter.date, 0, timeZone),
            lt: zonedTimeToUtc(nextDateString(filter.date), 0, timeZone),
          };

    const rows: DeskRow[] = await this.prisma.appointment.findMany({
      where: {
        clinicId: actor.clinicId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(range ? { startsAt: range } : {}),
      },
      orderBy: { startsAt: 'asc' },
      take: 500,
      select: DESK_SELECT,
    });

    return {
      timeZone,
      items: rows.map((row) => toDeskItem(row, now, timeZone)),
    };
  }

  /** Applies a staff action. The update only succeeds while the status is still the one that was checked. */
  async act(actor: AuthUser, id: string, action: StaffAction, now = new Date()) {
    const row = await this.prisma.appointment.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, status: true, startsAt: true },
    });
    if (!row) {
      throw new NotFoundException('Appointment not found.');
    }
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const onToday = sameClinicDay(row.startsAt, now, timeZone);
    const block = staffActionBlock(action, row.status, row.startsAt, now, onToday);
    if (block) {
      throw new ConflictException(block);
    }

    const target = targetStatusOf(action);
    const changed = await this.prisma.appointment.updateMany({
      where: { id: row.id, clinicId: actor.clinicId, status: row.status },
      data: { status: target },
    });
    if (changed.count === 0) {
      throw new ConflictException('This appointment was already changed. Reload the page.');
    }
    await this.audit.record(actor, 'update', 'appointments', row.id);
    return { id: row.id, status: target };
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

/** Shapes one booking for the desk, with the actions the screen may offer. */
/** The price steps for one visit: doctor price, each discount, and the total (same rule as the booking). */
export function visitBreakdown(row: {
  priceSnapshot: unknown;
  typeDiscountPercent: unknown;
  offerDiscountPercent: unknown;
}) {
  return priceBreakdown({
    doctorPrice: Number(row.priceSnapshot),
    typeDiscountPercent: Number(row.typeDiscountPercent),
    offerDiscountPercent: row.offerDiscountPercent === null ? 0 : Number(row.offerDiscountPercent),
  });
}

export function toDeskItem(row: DeskRow, now: Date, timeZone: string) {
  const onToday = sameClinicDay(row.startsAt, now, timeZone);
  const allowed = (action: StaffAction) =>
    staffActionBlock(action, row.status, row.startsAt, now, onToday) === null;
  return {
    id: row.id,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    kind: row.kind === 'consultation' ? 'consultation' : 'appointment',
    queueNumber: row.queueNumber,
    finalPrice: Number(row.finalPrice),
    breakdown: visitBreakdown(row),
    paid: row.payment !== null,
    doctor: { id: row.doctor.id, name: row.doctor.user.fullName },
    patient: { id: row.patient.id, name: row.patient.fullName, phone: row.patient.phone },
    actions: {
      confirm: allowed('confirm'),
      cancel: allowed('cancel'),
      noShow: allowed('no-show'),
      pay: paymentBlock(row.status, row.startsAt, now, row.payment !== null, onToday) === null,
    },
  };
}
