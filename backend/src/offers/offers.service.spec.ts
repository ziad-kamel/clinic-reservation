import { ConflictException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { OffersService } from './offers.service';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3_600_000);
const actor: AuthUser = {
  subjectType: 'staff',
  subjectId: 'u1',
  clinicId: 'c1',
  role: 'marketer',
} as AuthUser;

function row(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'o1',
    titleAr: 'عرض',
    titleEn: 'Offer',
    descriptionAr: 'وصف',
    descriptionEn: 'Desc',
    imagePath: 'c1/o1.jpg',
    discountPercent: { toString: () => '20' },
    discountAmount: null,
    price: null,
    targetType: 'appointment',
    offerTypeId: null,
    offerType: null,
    startsAt: hours(2),
    endsAt: hours(5),
    removedAt: null,
    allLabTests: true,
    labTests: [],
    ...overrides,
  };
}

function build(current: Record<string, unknown>) {
  const prisma = {
    offer: {
      findFirst: jest.fn().mockResolvedValue(current),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    offerLabTest: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const images = {
    upload: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    publicUrl: jest.fn().mockReturnValue('https://example.test/o1.jpg'),
  };
  const service = new OffersService(prisma as never, audit as never, images);
  return { service, prisma, audit, images };
}

const fields = {
  titleAr: 'عرض',
  titleEn: 'Offer',
  descriptionAr: 'وصف',
  descriptionEn: 'Desc',
  discountPercent: '25',
  startsAt: hours(3).toISOString(),
  endsAt: hours(6).toISOString(),
};

describe('OffersService', () => {
  it('refuses an edit once the offer has ended, without touching the row', async () => {
    const { service, prisma } = build(row({ startsAt: hours(-5), endsAt: hours(-1) }));
    await expect(service.update(actor, 'o1', fields, undefined, NOW)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.offer.updateMany).not.toHaveBeenCalled();
  });

  it('a running offer changes only its text, image and end date (D-368)', async () => {
    const { service, prisma } = build(row({ startsAt: hours(-1), endsAt: hours(3) }));
    await service.update(actor, 'o1', fields, undefined, NOW);
    const call = prisma.offer.updateMany.mock.calls[0][0];
    expect(call.where).toEqual(expect.objectContaining({ id: 'o1', clinicId: 'c1', endsAt: { gt: NOW } }));
    expect(call.where).not.toHaveProperty('startsAt');
    expect(call.data).toEqual(expect.objectContaining({ titleEn: 'Offer', endsAt: hours(6) }));
    for (const locked of ['discountPercent', 'discountAmount', 'price', 'targetType', 'startsAt', 'offerTypeId', 'allLabTests', 'labPricing', 'loggedInOnly']) {
      expect(call.data).not.toHaveProperty(locked);
    }
    expect(prisma.offerLabTest.deleteMany).not.toHaveBeenCalled();
  });

  it('edits an upcoming offer through a conditional update that still requires it not to have started', async () => {
    const { service, prisma } = build(row());
    await service.update(actor, 'o1', fields, undefined, NOW);
    expect(prisma.offer.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'o1',
          clinicId: 'c1',
          removedAt: null,
          startsAt: { gt: NOW },
        }),
      }),
    );
  });

  it('relaunches an ended offer with new dates, through a conditional update on the ended state (D-370)', async () => {
    const { service, prisma } = build(row({ startsAt: hours(-5), endsAt: hours(-1) }));
    const newDates = { ...fields, startsAt: hours(2).toISOString(), endsAt: hours(6).toISOString() };
    await service.relaunch(actor, 'o1', newDates as never, undefined, NOW);
    const call = prisma.offer.updateMany.mock.calls[0][0];
    expect(call.where).toEqual(expect.objectContaining({ id: 'o1', clinicId: 'c1', endsAt: { lte: NOW } }));
    expect(call.data).toEqual(expect.objectContaining({ startsAt: hours(2), endsAt: hours(6) }));
  });

  it('refuses to relaunch an offer that has not ended', async () => {
    const { service, prisma } = build(row());
    await expect(service.relaunch(actor, 'o1', fields as never, undefined, NOW)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.offer.updateMany).not.toHaveBeenCalled();
  });

  it('ends a running offer now and refuses one that is not running', async () => {
    const running = build(row({ startsAt: hours(-1), endsAt: hours(3) }));
    await running.service.end(actor, 'o1', NOW);
    expect(running.prisma.offer.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { endsAt: NOW } }),
    );

    const upcoming = build(row());
    await expect(upcoming.service.end(actor, 'o1', NOW)).rejects.toBeInstanceOf(ConflictException);
  });

  it('removes an offer as a soft delete and refuses a second removal', async () => {
    const first = build(row());
    await first.service.remove(actor, 'o1', NOW);
    expect(first.prisma.offer.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { removedAt: NOW } }),
    );

    const second = build(row({ removedAt: hours(-1) }));
    await expect(second.service.remove(actor, 'o1', NOW)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('OffersService.listActive', () => {
  it('asks only for offers running now that are not removed, biggest discount first', async () => {
    const { service, prisma } = build(row());
    prisma.offer.findMany = jest.fn().mockResolvedValue([]);
    await service.listActive('c1', NOW);
    expect(prisma.offer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: 'c1', removedAt: null, startsAt: { lte: NOW }, endsAt: { gt: NOW } },
        orderBy: [{ discountPercent: { sort: 'desc', nulls: 'last' } }, { endsAt: 'asc' }],
      }),
    );
  });

  it('returns only public fields, without the storage path or the creator', async () => {
    const { service, prisma } = build(row());
    prisma.offer.findMany = jest
      .fn()
      .mockResolvedValue([row({ startsAt: hours(-1), endsAt: hours(3) })]);
    const [offer] = await service.listActive('c1', NOW);
    expect(offer).toEqual({
      id: 'o1',
      titleAr: 'عرض',
      titleEn: 'Offer',
      descriptionAr: 'وصف',
      descriptionEn: 'Desc',
      imageUrl: 'https://example.test/o1.jpg',
      targetType: 'appointment',
      discountPercent: 20,
      discountAmount: null,
      price: null,
      specialtyId: null,
      bookNow: true,
      endsAt: hours(3).toISOString(),
    });
    expect(offer).not.toHaveProperty('imagePath');
  });
});
