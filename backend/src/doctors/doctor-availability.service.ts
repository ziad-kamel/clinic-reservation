import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { checkScheduleWindows } from './schedule.rules';
import type { CreateTimeOffDto, ReplaceScheduleDto } from './dto/doctor-availability.dto';
import { resolveTimeOff } from './time-off.rules';

const TIME_OFF_SELECT = { id: true, startsAt: true, endsAt: true, allDay: true, reason: true } as const;

/** A doctor's weekly working hours and time off (FR-D2, card 1.4, D-147 to D-150). */
@Injectable()
export class DoctorAvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getSchedule(actor: AuthUser, userId = actor.subjectId) {
    const doctor = await this.doctorFor(actor, userId);
    const windows = await this.prisma.doctorSchedule.findMany({
      where: { doctorId: doctor.id, clinicId: actor.clinicId },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
      select: { weekday: true, startMinute: true, endMinute: true },
    });
    return { windows };
  }

  /** Replaces the whole weekly schedule in one transaction, so a half-saved week is never stored. */
  async replaceSchedule(actor: AuthUser, dto: ReplaceScheduleDto, userId = actor.subjectId) {
    const doctor = await this.doctorFor(actor, userId);
    const problem = checkScheduleWindows(dto.windows);
    if (problem) {
      throw new BadRequestException(problem);
    }
    await this.prisma.$transaction([
      this.prisma.doctorSchedule.deleteMany({ where: { doctorId: doctor.id, clinicId: actor.clinicId } }),
      this.prisma.doctorSchedule.createMany({
        data: dto.windows.map((w) => ({
          clinicId: actor.clinicId,
          doctorId: doctor.id,
          weekday: w.weekday,
          startMinute: w.startMinute,
          endMinute: w.endMinute,
        })),
      }),
    ]);
    await this.audit.record(actor, 'update', 'doctor_schedules', doctor.id);
    return this.getSchedule(actor, userId);
  }

  /** Time off that has not ended yet, soonest first. timeZone lets the screen show times in clinic time. */
  async listTimeOff(actor: AuthUser, userId = actor.subjectId) {
    const doctor = await this.doctorFor(actor, userId);
    const items = await this.prisma.doctorTimeOff.findMany({
      where: { doctorId: doctor.id, clinicId: actor.clinicId, endsAt: { gt: new Date() } },
      orderBy: { startsAt: 'asc' },
      take: 200,
      select: TIME_OFF_SELECT,
    });
    return { timeZone: await this.clinicTimeZone(actor.clinicId), items };
  }

  async createTimeOff(actor: AuthUser, dto: CreateTimeOffDto, userId = actor.subjectId) {
    const doctor = await this.doctorFor(actor, userId);
    const timeZone = await this.clinicTimeZone(actor.clinicId);
    const { startsAt, endsAt } = resolveTimeOff(dto, timeZone);
    const row = await this.prisma.doctorTimeOff.create({
      data: {
        clinicId: actor.clinicId,
        doctorId: doctor.id,
        startsAt,
        endsAt,
        allDay: dto.allDay,
        reason: dto.reason?.trim() || null,
      },
      select: TIME_OFF_SELECT,
    });
    await this.audit.record(actor, 'create', 'doctor_time_off', row.id);
    return row;
  }

  async deleteTimeOff(actor: AuthUser, id: string, userId = actor.subjectId) {
    const doctor = await this.doctorFor(actor, userId);
    const row = await this.prisma.doctorTimeOff.findFirst({
      where: { id, doctorId: doctor.id, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!row) {
      throw new NotFoundException('Time off not found.');
    }
    await this.prisma.doctorTimeOff.delete({ where: { id: row.id } });
    await this.audit.record(actor, 'delete', 'doctor_time_off', row.id);
  }

  /** The doctor the call is about: the signed-in doctor, or the doctor a super admin picks (D-366). */
  private async doctorFor(actor: AuthUser, userId: string): Promise<{ id: string }> {
    const doctor = await this.prisma.doctor.findFirst({
      where: { userId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor profile not found.');
    }
    return doctor;
  }

  private async clinicTimeZone(clinicId: string): Promise<string> {
    const clinic = await this.prisma.clinic.findUnique({ where: { id: clinicId }, select: { timezone: true } });
    if (!clinic) {
      throw new NotFoundException('Clinic not found.');
    }
    return clinic.timezone;
  }
}
