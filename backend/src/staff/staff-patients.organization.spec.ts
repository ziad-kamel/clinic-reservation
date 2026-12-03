import { BadRequestException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service';
import type { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { StaffPatientsService } from './staff-patients.service';

// Card 11.7 (D-219): a patient type can require an organization name.
const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const COMPANY = '55555555-5555-4555-8555-555555555555';
const NORMAL = '66666666-6666-4666-8666-666666666666';
const actor: AuthUser = {
  subjectType: 'staff',
  subjectId: '77777777-7777-4777-8777-777777777777',
  clinicId: CLINIC,
  role: 'staff',
};

const TYPES: Record<string, { id: string; discountPercent: { toString(): string }; requiresOrganizationName: boolean }> = {
  [COMPANY]: { id: COMPANY, discountPercent: { toString: () => '10' }, requiresOrganizationName: true },
  [NORMAL]: { id: NORMAL, discountPercent: { toString: () => '0' }, requiresOrganizationName: false },
};

function build() {
  const update = jest.fn().mockResolvedValue({});
  const tx = {
    patient: {
      findFirst: jest.fn().mockResolvedValue({ id: PATIENT }),
      update,
    },
    appointment: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
  };
  const prisma = {
    patientType: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) => Promise.resolve(TYPES[where.id] ?? null)),
    },
    patient: {
      findFirst: jest.fn().mockResolvedValue({
        id: PATIENT,
        fullName: 'Sara Ali',
        phone: '+201012345678',
        consentWhatsapp: true,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        organizationName: null,
        patientType: { id: NORMAL, code: 'normal', nameAr: 'عادي', nameEn: 'Normal', discountPercent: 0 },
      }),
    },
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const service = new StaffPatientsService(
    prisma as unknown as PrismaService,
    { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService,
    {} as unknown as AuthService,
  );
  return { service, update };
}

describe('organization name rule (card 11.7, D-219)', () => {
  it('a type that requires a name, set without one, is refused with 400 and nothing changes', async () => {
    const { service, update } = build();
    await expect(service.setType(actor, PATIENT, COMPANY)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setType(actor, PATIENT, COMPANY, '   ')).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('stores the trimmed organization name with a type that requires one', async () => {
    const { service, update } = build();
    await service.setType(actor, PATIENT, COMPANY, '  Acme Ltd  ');
    expect(update).toHaveBeenCalledWith({
      where: { id: PATIENT },
      data: { patientTypeId: COMPANY, organizationName: 'Acme Ltd' },
    });
  });

  it('changing to a type without the flag clears the stored organization name', async () => {
    const { service, update } = build();
    await service.setType(actor, PATIENT, NORMAL, 'Acme Ltd');
    expect(update).toHaveBeenCalledWith({
      where: { id: PATIENT },
      data: { patientTypeId: NORMAL, organizationName: null },
    });
  });
});
