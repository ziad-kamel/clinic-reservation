import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { SpecialtyDto } from './dto/specialty.dto';

const SPECIALTY_SELECT = { id: true, nameAr: true, nameEn: true, emoji: true } as const;

@Injectable()
export class SpecialtiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list(actor: AuthUser) {
    return this.prisma.specialty.findMany({
      where: { clinicId: actor.clinicId },
      orderBy: { nameEn: 'asc' },
      select: SPECIALTY_SELECT,
    });
  }

  async create(actor: AuthUser, dto: SpecialtyDto) {
    const names = this.clean(dto);
    await this.ensureNameFree(actor.clinicId, names.nameEn);
    const specialty = await this.prisma.specialty.create({
      data: { clinicId: actor.clinicId, ...names },
      select: SPECIALTY_SELECT,
    });
    await this.audit.record(actor, 'create', 'specialties', specialty.id);
    return specialty;
  }

  async update(actor: AuthUser, id: string, dto: SpecialtyDto) {
    await this.findOwn(actor, id);
    const { emoji, ...names } = this.clean(dto);
    await this.ensureNameFree(actor.clinicId, names.nameEn, id);
    // Leaving emoji out of the request keeps the current one; null clears it.
    const data = dto.emoji === undefined ? names : { ...names, emoji };
    const specialty = await this.prisma.specialty.update({ where: { id }, data, select: SPECIALTY_SELECT });
    await this.audit.record(actor, 'update', 'specialties', id);
    return specialty;
  }

  async remove(actor: AuthUser, id: string): Promise<void> {
    await this.findOwn(actor, id);
    const doctors = await this.prisma.doctor.count({ where: { specialtyId: id, clinicId: actor.clinicId } });
    if (doctors > 0) {
      throw new ConflictException('Doctors use this specialty. Move them to another specialty before deleting it.');
    }
    await this.prisma.specialty.delete({ where: { id } });
    await this.audit.record(actor, 'delete', 'specialties', id);
  }

  private async findOwn(actor: AuthUser, id: string) {
    const specialty = await this.prisma.specialty.findFirst({ where: { id, clinicId: actor.clinicId }, select: { id: true } });
    if (!specialty) {
      throw new NotFoundException('Specialty not found.');
    }
    return specialty;
  }

  private async ensureNameFree(clinicId: string, nameEn: string, exceptId?: string): Promise<void> {
    const clash = await this.prisma.specialty.findFirst({
      where: { clinicId, nameEn, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException('A specialty with this English name already exists.');
    }
  }

  private clean(dto: SpecialtyDto): { nameAr: string; nameEn: string; emoji: string | null } {
    return { nameAr: dto.nameAr.trim(), nameEn: dto.nameEn.trim(), emoji: dto.emoji?.trim() || null };
  }
}
