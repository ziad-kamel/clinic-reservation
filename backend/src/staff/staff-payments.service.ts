import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { isExclusionViolation } from '../appointments/booking.rules';
import { changeFor, paymentBlock } from './payment.rules';
import { visitBreakdown } from './staff-appointments.service';
import { sameClinicDay } from '../doctors/timezone';

const ALREADY_PAID = 'This visit is already paid.';

/** Payments at the front desk and the receipt (card 10.8, D-207). Staff role only. */
@Injectable()
export class StaffPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(actor: AuthUser, appointmentId: string, amountPaid: number, now = new Date()) {
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId },
      select: { id: true, status: true, startsAt: true, finalPrice: true, payment: { select: { id: true } } },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { timezone: true },
    });
    const onToday = clinic ? sameClinicDay(visit.startsAt, now, clinic.timezone) : false;
    const block = paymentBlock(visit.status, visit.startsAt, now, visit.payment !== null, onToday);
    if (block) {
      throw new ConflictException(block);
    }

    const price = Number(visit.finalPrice);
    const { covers, change } = changeFor(price, amountPaid);
    if (!covers) {
      throw new BadRequestException('The payment must cover the full price.');
    }
    try {
      const payment = await this.prisma.payment.create({
        data: {
          clinicId: actor.clinicId,
          appointmentId: visit.id,
          amountPaid,
          changeGiven: change,
          recordedByUserId: actor.subjectId,
        },
        select: { id: true },
      });
      await this.audit.record(actor, 'create', 'payments', payment.id);
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002' || isExclusionViolation(err)) {
        throw new ConflictException(ALREADY_PAID);
      }
      throw err;
    }
    return { appointmentId: visit.id, finalPrice: price, amountPaid, changeGiven: change };
  }

  /** The receipt for one visit: what it cost, what was paid, and the change. Clinic time. */
  async receipt(actor: AuthUser, appointmentId: string) {
    const visit = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, clinicId: actor.clinicId },
      select: {
        id: true,
        startsAt: true,
        kind: true,
        queueNumber: true,
        priceSnapshot: true,
        typeDiscountPercent: true,
        offerDiscountPercent: true,
        finalPrice: true,
        doctor: { select: { user: { select: { fullName: true } } } },
        patient: { select: { fullName: true } },
        payment: { select: { amountPaid: true, changeGiven: true, createdAt: true } },
      },
    });
    if (!visit) {
      throw new NotFoundException('Visit not found.');
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { name: true, timezone: true },
    });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return {
      clinicName: clinic.name,
      timeZone: clinic.timezone,
      visitId: visit.id,
      startsAt: visit.startsAt.toISOString(),
      kind: visit.kind === 'consultation' ? 'consultation' : 'appointment',
      queueNumber: visit.queueNumber,
      patientName: visit.patient.fullName,
      doctorName: visit.doctor.user.fullName,
      price: Number(visit.priceSnapshot),
      typeDiscountPercent: Number(visit.typeDiscountPercent),
      offerDiscountPercent: visit.offerDiscountPercent === null ? null : Number(visit.offerDiscountPercent),
      finalPrice: Number(visit.finalPrice),
      breakdown: visitBreakdown(visit),
      paid: visit.payment !== null,
      amountPaid: visit.payment ? Number(visit.payment.amountPaid) : null,
      changeGiven: visit.payment ? Number(visit.payment.changeGiven) : null,
      paidAt: visit.payment ? visit.payment.createdAt.toISOString() : null,
    };
  }
}
