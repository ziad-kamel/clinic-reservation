import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { generateTemporaryPassword } from '../accounts/temporary-password';
import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../auth/auth.types';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../prisma/prisma.service';
import type { SearchPatientsQueryDto } from './dto/staff-patients.dto';
import { parsePatientSearch } from './patient-search.rules';
import { recalculateForNewType, OPEN_STATUSES } from './patient-type-recalc.rules';

const PATIENT_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  consentWhatsapp: true,
  createdAt: true,
  organizationName: true,
  patientType: {
    select: { id: true, code: true, nameAr: true, nameEn: true, discountPercent: true },
  },
} as const;

/**
 * Patient search and patient types for the desk (card 3.2, FR-S6, D-17).
 * The desk sees identity and type only: never medical history or complaints (FR-S5).
 */
@Injectable()
export class StaffPatientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  /**
   * Patients of the clinic, A to Z by name, one page at a time (D-217). A search term narrows the list by name or
   * phone. The id breaks ties, so a page never repeats or skips a patient.
   */
  async search(actor: AuthUser, query: SearchPatientsQueryDto) {
    const term = query.q?.trim() ?? '';
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 50;
    const where = {
      clinicId: actor.clinicId,
      ...(term ? { OR: nameOrPhoneMatch(term) } : {}),
      ...(query.patientTypeId ? { patientTypeId: query.patientTypeId } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.patient.findMany({
        where,
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: PATIENT_SELECT,
      }),
      this.prisma.patient.count({ where }),
    ]);
    return { items: rows.map(toPatientView), total, page, pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.patient.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: PATIENT_SELECT,
    });
    if (!row) {
      throw new NotFoundException('Patient not found.');
    }
    return toPatientView(row);
  }

  /** The patient's recent visits, for linking a test result to a visit. No complaint is returned (FR-S5). */
  async appointments(actor: AuthUser, patientId: string) {
    await this.findOne(actor, patientId);
    const rows = await this.prisma.appointment.findMany({
      where: { clinicId: actor.clinicId, patientId },
      orderBy: { startsAt: 'desc' },
      take: 50,
      select: {
        id: true,
        startsAt: true,
        status: true,
        doctor: { select: { user: { select: { fullName: true } } } },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        startsAt: row.startsAt.toISOString(),
        status: row.status,
        doctorName: row.doctor.user.fullName,
      })),
    };
  }

  /** Every patient type of the clinic, for the desk's type selector. */
  async patientTypes(actor: AuthUser) {
    const rows = await this.prisma.patientType.findMany({
      where: { clinicId: actor.clinicId },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        nameAr: true,
        nameEn: true,
        discountPercent: true,
        requiresOrganizationName: true,
      },
    });
    return rows.map((row) => ({ ...row, discountPercent: Number(row.discountPercent) }));
  }

  /**
   * Sets a temporary password for a patient who cannot use WhatsApp reset yet (card 3.3, FR-S7).
   * The password is returned once and stored only as a hash. The patient's sessions end now.
   */
  async temporaryPassword(actor: AuthUser, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
    const temporaryPassword = generateTemporaryPassword();
    await this.prisma.patient.update({
      where: { id: patientId },
      data: { passwordHash: await hashPassword(temporaryPassword) },
    });
    await this.auth.endSessions('patient', patientId);
    await this.audit.record(actor, 'update', 'patients', patientId);
    return { patientId, temporaryPassword };
  }

  /**
   * Sets the patient's type and reprices their open bookings (pending and confirmed) at the new discount.
   * Bookings that are finished or cancelled keep their prices (D-17).
   */
  async setType(actor: AuthUser, patientId: string, patientTypeId: string, organizationName?: string) {
    const type = await this.prisma.patientType.findFirst({
      where: { id: patientTypeId, clinicId: actor.clinicId },
      select: { id: true, discountPercent: true, requiresOrganizationName: true },
    });
    if (!type) {
      throw new NotFoundException('Patient type not found.');
    }
    // D-219: a type that requires an organization name needs one. Other types store none.
    const organization = type.requiresOrganizationName ? organizationName?.trim() || null : null;
    if (type.requiresOrganizationName && !organization) {
      throw new BadRequestException('This patient type needs an organization name.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const patient = await tx.patient.findFirst({
        where: { id: patientId, clinicId: actor.clinicId },
        select: { id: true },
      });
      if (!patient) {
        throw new NotFoundException('Patient not found.');
      }
      await tx.patient.update({
        where: { id: patientId },
        data: { patientTypeId: type.id, organizationName: organization },
      });

      const open = await tx.appointment.findMany({
        where: { clinicId: actor.clinicId, patientId, status: { in: [...OPEN_STATUSES] } },
        select: { id: true, status: true, priceSnapshot: true, offerDiscountPercent: true },
      });
      let repriced = 0;
      for (const booking of open) {
        const next = recalculateForNewType(
          {
            status: booking.status,
            priceSnapshot: Number(booking.priceSnapshot),
            offerDiscountPercent:
              booking.offerDiscountPercent === null ? null : Number(booking.offerDiscountPercent),
          },
          Number(type.discountPercent),
        );
        if (!next) continue;
        await tx.appointment.update({
          where: { id: booking.id },
          data: { typeDiscountPercent: next.typeDiscountPercent, finalPrice: next.finalPrice },
        });
        repriced += 1;
      }
      return { repriced };
    });

    await this.audit.record(actor, 'update', 'patients', patientId);
    return { patient: await this.findOne(actor, patientId), repricedAppointments: result.repriced };
  }
}

type PatientRow = {
  id: string;
  fullName: string;
  phone: string;
  consentWhatsapp: boolean;
  createdAt: Date;
  organizationName: string | null;
  patientType: {
    id: string;
    code: string;
    nameAr: string;
    nameEn: string;
    discountPercent: unknown;
  };
};

export function toPatientView(row: PatientRow) {
  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    consentWhatsapp: row.consentWhatsapp,
    createdAt: row.createdAt.toISOString(),
    organizationName: row.organizationName,
    patientType: {
      id: row.patientType.id,
      code: row.patientType.code,
      nameAr: row.patientType.nameAr,
      nameEn: row.patientType.nameEn,
      discountPercent: Number(row.patientType.discountPercent),
    },
  };
}

/** A name match, or a phone match when the term looks like a phone number (see parsePatientSearch). */
function nameOrPhoneMatch(term: string) {
  const { phoneDigits, name } = parsePatientSearch(term);
  return [
    ...(phoneDigits ? [{ phone: { contains: phoneDigits } }] : []),
    { fullName: { contains: name, mode: 'insensitive' as const } },
  ];
}
