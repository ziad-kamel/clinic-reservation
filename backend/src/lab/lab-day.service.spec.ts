import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { LabDayService } from './lab-day.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const BOOKING = '22222222-2222-4222-8222-222222222222';
const STAFF = { clinicId: CLINIC, subjectId: '33333333-3333-4333-8333-333333333333' } as AuthUser;
const NOW = new Date('2026-12-17T10:00:00.000Z');

function service(row: { source: string; confirmedAt: Date | null } | null) {
  const labBooking = {
    findFirst: jest.fn().mockResolvedValue(row ? { id: BOOKING, ...row } : null),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma = { labBooking } as unknown as PrismaService;
  return { svc: new LabDayService(prisma), labBooking };
}

describe('lab day list: confirming online bookings (card F, D-313)', () => {
  it('confirms an online booking that is waiting', async () => {
    const { svc, labBooking } = service({ source: 'patient', confirmedAt: null });
    await expect(svc.confirm(STAFF, BOOKING, NOW)).resolves.toEqual({ id: BOOKING, confirmed: true });
    expect(labBooking.updateMany).toHaveBeenCalledWith({
      where: { id: BOOKING, clinicId: CLINIC, confirmedAt: null },
      data: { confirmedAt: NOW, confirmedByUserId: STAFF.subjectId },
    });
  });

  it('does nothing again for a booking that is already confirmed', async () => {
    const { svc, labBooking } = service({ source: 'patient', confirmedAt: NOW });
    await expect(svc.confirm(STAFF, BOOKING, NOW)).resolves.toEqual({ id: BOOKING, confirmed: true });
    expect(labBooking.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to confirm a desk or lab booking, which is confirmed already', async () => {
    const { svc } = service({ source: 'desk', confirmedAt: NOW });
    await expect(svc.confirm(STAFF, BOOKING, NOW)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reports a booking from another clinic, or a missing one, as not found', async () => {
    const { svc } = service(null);
    await expect(svc.confirm(STAFF, BOOKING, NOW)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('lab day list: waiting and confirmed rows', () => {
  it('marks online bookings without a confirmation as waiting, and the rest as confirmed', async () => {
    const rows = [
      { id: 'a', createdAt: NOW, source: 'patient', confirmedAt: null, patient: { fullName: 'A', phone: '01000000001' }, items: [] },
      { id: 'b', createdAt: NOW, source: 'desk', confirmedAt: NOW, patient: { fullName: 'B', phone: '01000000002' }, items: [] },
    ];
    const prisma = {
      clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      labBooking: { findMany: jest.fn().mockResolvedValue(rows) },
      offerBooking: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const result = await new LabDayService(prisma).dayBookings(CLINIC, '2026-12-17', NOW);
    expect(result.date).toBe('2026-12-17');
    expect(result.items.map((i) => [i.id, i.status, i.confirmable])).toEqual([
      ['a', 'waiting', true],
      ['b', 'confirmed', false],
    ]);
  });
});

describe('lab day list: guest lab offer bookings (D-353)', () => {
  it('shows a guest booking as guest, not confirmable, with its tests', async () => {
    const prisma = {
      clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      labBooking: { findMany: jest.fn().mockResolvedValue([]) },
      offerBooking: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'g1',
            createdAt: NOW,
            fullName: 'Guest Name',
            phone: '01000000003',
            confirmedAt: null,
            labTests: [{ nameAr: 'سكر', nameEn: 'CBC' }],
          },
        ]),
      },
    } as unknown as PrismaService;
    const result = await new LabDayService(prisma).dayBookings(CLINIC, '2026-12-17', NOW);
    expect(result.items).toEqual([
      {
        id: 'g1',
        createdAt: NOW,
        source: 'guest_offer',
        patientName: 'Guest Name',
        patientPhone: '01000000003',
        tests: [{ nameAr: 'سكر', nameEn: 'CBC' }],
        status: 'guest',
        confirmable: true,
        guestConfirmed: false,
      },
    ]);
  });

  it('keeps a confirmed guest booking as guest, with its confirmed mark and no button', async () => {
    const prisma = {
      clinic: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
      labBooking: { findMany: jest.fn().mockResolvedValue([]) },
      offerBooking: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'g2', createdAt: NOW, fullName: 'G', phone: '01000000004', confirmedAt: NOW, labTests: [] },
        ]),
      },
    } as unknown as PrismaService;
    const [item] = (await new LabDayService(prisma).dayBookings(CLINIC, '2026-12-17', NOW)).items;
    expect([item.status, item.confirmable, item.guestConfirmed]).toEqual(['guest', false, true]);
  });

  it('confirms a guest booking once and refuses one that is not a guest booking', async () => {
    const offerBooking = {
      findFirst: jest.fn().mockResolvedValue({ id: 'g1', confirmedAt: null }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const svc = new LabDayService({ offerBooking } as unknown as PrismaService);
    await expect(svc.confirmGuest(STAFF, 'g1', NOW)).resolves.toEqual({ id: 'g1', confirmed: true });
    expect(offerBooking.updateMany).toHaveBeenCalledWith({
      where: { id: 'g1', clinicId: CLINIC, confirmedAt: null },
      data: { confirmedAt: NOW, confirmedByUserId: STAFF.subjectId },
    });
    offerBooking.findFirst.mockResolvedValueOnce(null);
    await expect(svc.confirmGuest(STAFF, 'x', NOW)).rejects.toBeInstanceOf(NotFoundException);
  });
});
