import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePatientTypeDto, UpdatePatientTypeDto } from './dto/patient-type.dto';

const PATIENT_TYPE_SELECT = {
  id: true,
  code: true,
  nameAr: true,
  nameEn: true,
  discountPercent: true,
  requiresOrganizationName: true,
} as const;

type PatientTypeRow = {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  discountPercent: unknown;
  requiresOrganizationName: boolean;
};

/** Discounts leave the database as Decimal. The API sends them as plain numbers. */
function toApi(row: PatientTypeRow) {
  return { ...row, discountPercent: Number(row.discountPercent) };
}

@Injectable()
export class PatientTypesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser) {
    const rows = await this.prisma.patientType.findMany({
      where: { clinicId: actor.clinicId },
      orderBy: { code: 'asc' },
      select: PATIENT_TYPE_SELECT,
    });
    return rows.map(toApi);
  }

  async create(actor: AuthUser, dto: CreatePatientTypeDto) {
    const code = dto.code;
    const clash = await this.prisma.patientType.findFirst({
      where: { clinicId: actor.clinicId, code },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException('A patient type with this code already exists.');
    }
    const row = await this.prisma.patientType.create({
      data: {
        clinicId: actor.clinicId,
        code,
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn.trim(),
        discountPercent: dto.discountPercent,
        requiresOrganizationName: dto.requiresOrganizationName ?? false,
      },
      select: PATIENT_TYPE_SELECT,
    });
    await this.audit.record(actor, 'create', 'patient_types', row.id);
    return toApi(row);
  }

  /** The code is fixed after creation. Only names and the discount change. */
  async update(actor: AuthUser, id: string, dto: UpdatePatientTypeDto) {
    await this.findOwn(actor, id);
    const row = await this.prisma.patientType.update({
      where: { id },
      data: {
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn.trim(),
        discountPercent: dto.discountPercent,
        ...(dto.requiresOrganizationName !== undefined
          ? { requiresOrganizationName: dto.requiresOrganizationName }
          : {}),
      },
      select: PATIENT_TYPE_SELECT,
    });
    await this.audit.record(actor, 'update', 'patient_types', id);
    return toApi(row);
  }

  async remove(actor: AuthUser, id: string): Promise<void> {
    await this.findOwn(actor, id);
    const patients = await this.prisma.patient.count({ where: { patientTypeId: id, clinicId: actor.clinicId } });
    if (patients > 0) {
      throw new ConflictException('Patients have this type. Move them to another type before deleting it.');
    }
    await this.prisma.patientType.delete({ where: { id } });
    await this.audit.record(actor, 'delete', 'patient_types', id);
  }

  private async findOwn(actor: AuthUser, id: string) {
    const row = await this.prisma.patientType.findFirst({ where: { id, clinicId: actor.clinicId }, select: { id: true } });
    if (!row) {
      throw new NotFoundException('Patient type not found.');
    }
    return row;
  }
}
