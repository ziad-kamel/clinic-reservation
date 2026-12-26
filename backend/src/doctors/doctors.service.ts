import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignSpecialtyDto } from './dto/assign-specialty.dto';
import type { UpdateDoctorProfileDto } from './dto/doctor-profile.dto';
import { DOCTOR_PHOTO_STORE, type DoctorPhotoStore } from './doctor-photo-store';
import { checkDoctorPhoto, doctorPhotoPath, type UploadedDoctorPhoto } from './doctor-photo.rules';

const PROFILE_SELECT = {
  id: true,
  price: true,
  consultationPrice: true,
  photoPath: true,
  slotMinutes: true,
  specialty: { select: { id: true, nameAr: true, nameEn: true, emoji: true } },
  user: { select: { id: true, fullName: true, email: true } },
} as const;

type ProfileRow = {
  id: string;
  price: unknown;
  consultationPrice: unknown;
  photoPath: string | null;
  slotMinutes: number | null;
  specialty: { id: string; nameAr: string; nameEn: string; emoji: string | null } | null;
  user: { id: string; fullName: string; email: string };
};

function toApi(row: ProfileRow, photoUrl: string | null) {
  return {
    id: row.id,
    userId: row.user.id,
    fullName: row.user.fullName,
    email: row.user.email,
    specialty: row.specialty,
    price: row.price === null ? null : Number(row.price),
    consultationPrice: row.consultationPrice === null ? null : Number(row.consultationPrice),
    photoUrl,
    slotMinutes: row.slotMinutes,
  };
}

@Injectable()
export class DoctorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(DOCTOR_PHOTO_STORE) private readonly photos: DoctorPhotoStore,
  ) {}

  /** A doctor's profile: the signed-in doctor's own, or the one a super admin picks (D-366). */
  async getOwnProfile(actor: AuthUser, userId = actor.subjectId) {
    const row = await this.prisma.doctor.findFirst({
      where: { userId, clinicId: actor.clinicId },
      select: PROFILE_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Doctor profile not found.');
    }
    return toApi(row, this.photos.publicUrl(row.photoPath));
  }

  /** Saves price and slot length. A super admin can save another doctor's (D-366); the audit row names the admin. */
  async updateOwnProfile(actor: AuthUser, dto: UpdateDoctorProfileDto, userId = actor.subjectId) {
    const existing = await this.prisma.doctor.findFirst({
      where: { userId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Doctor profile not found.');
    }
    const row = await this.prisma.doctor.update({
      where: { id: existing.id },
      data: {
        price: dto.price,
        slotMinutes: dto.slotMinutes,
        ...(dto.consultationPrice !== undefined
          ? { consultationPrice: dto.consultationPrice }
          : {}),
      },
      select: PROFILE_SELECT,
    });
    await this.audit.record(actor, 'update', 'doctors', existing.id);
    return toApi(row, this.photos.publicUrl(row.photoPath));
  }

  /** The doctor's own photo (D-211). The old file is removed after the new one is saved. */
  async setOwnPhoto(actor: AuthUser, photo: UploadedDoctorPhoto | undefined, version = Date.now()) {
    if (!photo) {
      throw new BadRequestException('Choose a photo.');
    }
    const check = checkDoctorPhoto(photo.buffer);
    if (!check.ok) {
      throw new BadRequestException(check.reason);
    }
    const existing = await this.prisma.doctor.findFirst({
      where: { userId: actor.subjectId, clinicId: actor.clinicId },
      select: { id: true, photoPath: true },
    });
    if (!existing) {
      throw new NotFoundException('Doctor profile not found.');
    }
    const path = doctorPhotoPath(actor.clinicId, existing.id, check.extension, version);
    await this.photos.upload(path, photo.buffer, photo.mimetype);
    let row;
    try {
      row = await this.prisma.doctor.update({
        where: { id: existing.id },
        data: { photoPath: path },
        select: PROFILE_SELECT,
      });
    } catch (error) {
      await this.photos.remove(path).catch(() => undefined);
      throw error;
    }
    if (existing.photoPath && existing.photoPath !== path) {
      await this.photos.remove(existing.photoPath).catch(() => undefined);
    }
    await this.audit.record(actor, 'update', 'doctors', existing.id);
    return toApi(row, this.photos.publicUrl(row.photoPath));
  }

  /** Every doctor in the clinic, for the super admin's doctor settings page (D-366). */
  async listDoctors(actor: AuthUser) {
    const rows = await this.prisma.doctor.findMany({
      where: { clinicId: actor.clinicId },
      orderBy: { user: { fullName: 'asc' } },
      take: 500,
      select: PROFILE_SELECT,
    });
    return {
      items: rows.map((row) => toApi(row, this.photos.publicUrl(row.photoPath))),
    };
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
    return toApi(row, this.photos.publicUrl(row.photoPath));
  }
}
