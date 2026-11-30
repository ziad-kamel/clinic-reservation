import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignSpecialtyDto } from './dto/assign-specialty.dto';
import type { UpdateDoctorProfileDto } from './dto/doctor-profile.dto';

const PROFILE_SELECT = {
  id: true,
  price: true,
  slotMinutes: true,
  specialty: { select: { id: true, nameAr: true, nameEn: true } },
  user: { select: { id: true, fullName: true, email: true } },
} as const;

type ProfileRow = {
  id: string;
  price: unknown;
  slotMinutes: number | null;
  specialty: { id: string; nameAr: string; nameEn: string } | null;
  user: { id: string; fullName: string; email: string };
};

function toApi(row: ProfileRow) {
  return {
    id: row.id,
    userId: row.user.id,
    fullName: row.user.fullName,
    email: row.user.email,
    specialty: row.specialty,
    price: row.price === null ? null : Number(row.price),
    slotMinutes: row.slotMinutes,
  };
}

@Injectable()
export class DoctorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getOwnProfile(actor: AuthUser) {
    const row = await this.prisma.doctor.findFirst({
      where: { userId: actor.subjectId, clinicId: actor.clinicId },
      select: PROFILE_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Doctor profile not found.');
    }
    return toApi(row);
  }

  async updateOwnProfile(actor: AuthUser, dto: UpdateDoctorProfileDto) {
    const existing = await this.prisma.doctor.findFirst({
      where: { userId: actor.subjectId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Doctor profile not found.');
    }
    const row = await this.prisma.doctor.update({
      where: { id: existing.id },
      data: { price: dto.price, slotMinutes: dto.slotMinutes },
      select: PROFILE_SELECT,
    });
    await this.audit.record(actor, 'update', 'doctors', existing.id);
    return toApi(row);
  }

  /** Super-admin or manager sets the specialty of a doctor account. */
  async assignSpecialty(actor: AuthUser, userId: string, dto: AssignSpecialtyDto) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { userId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found.');
    }
    if (dto.specialtyId !== null) {
      const specialty = await this.prisma.specialty.findFirst({
        where: { id: dto.specialtyId, clinicId: actor.clinicId },
        select: { id: true },
      });
      if (!specialty) {
        throw new NotFoundException('Specialty not found.');
      }
    }
    const row = await this.prisma.doctor.update({
      where: { id: doctor.id },
      data: { specialtyId: dto.specialtyId },
      select: PROFILE_SELECT,
    });
    await this.audit.record(actor, 'update', 'doctors', doctor.id);
    return toApi(row);
  }
}
