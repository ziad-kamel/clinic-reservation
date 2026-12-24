import { BadRequestException, ConflictException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { OfferTypesService } from './offer-types.service';

const actor = { subjectType: 'staff', subjectId: 'u1', clinicId: 'c1', role: 'marketer' } as AuthUser;
const SPECIALTY = '6f1f4c1e-2b7a-4c55-9d1e-3a8b7c6d5e4f';
const NOW = new Date('2026-12-24T12:00:00.000Z');

function build(current: { id: string; specialtyId: string | null } | null, offersUsingType = 0) {
  const prisma = {
    offerType: {
      findFirst: jest.fn().mockResolvedValue(current),
      create: jest.fn().mockResolvedValue({
        id: 't1', nameAr: 'أشعة', nameEn: 'Radiology', specialtyId: null, bookNow: true, specialty: null,
      }),
      update: jest.fn().mockResolvedValue({
        id: 't1', nameAr: 'أشعة', nameEn: 'Radiology', specialtyId: SPECIALTY, bookNow: true,
        specialty: { nameAr: 'قلب', nameEn: 'Cardio' },
      }),
    },
    specialty: { count: jest.fn().mockResolvedValue(1) },
    offer: { count: jest.fn().mockResolvedValue(offersUsingType) },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  return { service: new OfferTypesService(prisma as never, audit as never), prisma, audit };
}

const general = { nameAr: 'أشعة', nameEn: 'Radiology', specialtyId: null, bookNow: true };

describe('OfferTypesService', () => {
  it('creates a general type with no specialization, and audits it', async () => {
    const { service, prisma, audit } = build(null);
    const dto = await service.create(actor, general);
    expect(prisma.offerType.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ clinicId: 'c1', specialtyId: null }) }),
    );
    expect(dto.targetType).toBe('general');
    expect(audit.record).toHaveBeenCalledWith(actor, 'create', 'offer_types', 't1');
  });

  it('refuses a specialization that is not in the clinic', async () => {
    const { service, prisma } = build(null);
    prisma.specialty.count.mockResolvedValue(0);
    await expect(service.create(actor, { ...general, specialtyId: SPECIALTY })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.offerType.create).not.toHaveBeenCalled();
  });

  it('refuses to switch a used type between a doctor visit and a general type', async () => {
    const { service, prisma } = build({ id: 't1', specialtyId: null }, 3);
    await expect(service.update(actor, 't1', { ...general, specialtyId: SPECIALTY })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.offerType.update).not.toHaveBeenCalled();
  });

  it('allows a specialization change on a used doctor visit type', async () => {
    const { service, prisma } = build({ id: 't1', specialtyId: SPECIALTY }, 3);
    await service.update(actor, 't1', { ...general, specialtyId: SPECIALTY });
    expect(prisma.offerType.update).toHaveBeenCalled();
  });

  it('removes a type as a soft delete, and keeps it out of the list', async () => {
    const { service, prisma } = build({ id: 't1', specialtyId: null });
    await service.remove(actor, 't1', NOW);
    expect(prisma.offerType.update).toHaveBeenCalledWith({ where: { id: 't1' }, data: { removedAt: NOW } });
  });
});
