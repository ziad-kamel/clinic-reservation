import { BadRequestException, ConflictException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { verifyPassword } from '../auth/password';
import { StaffBookingService } from './staff-booking.service';

const actor: AuthUser = {
  clinicId: '11111111-1111-4111-8111-111111111111',
  subjectType: 'staff',
  subjectId: '22222222-2222-4222-8222-222222222222',
  role: 'staff',
} as unknown as AuthUser;

function build(options: { taken?: boolean } = {}) {
  let created: { passwordHash: string; mustChangePassword: boolean; phone: string } | null = null;
  const prisma = {
    patientType: { findFirst: jest.fn().mockResolvedValue({ id: 'type-normal' }) },
    patient: {
      findUnique: jest.fn().mockResolvedValue(options.taken ? { id: 'existing' } : null),
      create: jest.fn().mockImplementation(async ({ data }) => {
        created = data;
        return { id: 'new-patient', fullName: data.fullName, phone: data.phone };
      }),
    },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const appointments = { bookFor: jest.fn().mockResolvedValue({ appointment: { id: 'a1' } }) };
  const service = new StaffBookingService(prisma as never, audit as never, appointments as never);
  return { service, prisma, audit, appointments, created: () => created };
}

describe('StaffBookingService.createPatient', () => {
  it('creates the patient with the phone number as the first password, and asks them to change it', async () => {
    const { service, created } = build();
    const patient = await service.createPatient(actor, { fullName: '  Mona Ali ', phone: '+20 100 123 4567' });

    expect(patient).toEqual({ id: 'new-patient', fullName: 'Mona Ali', phone: '+201001234567' });
    const row = created()!;
    expect(row.mustChangePassword).toBe(true);
    expect(await verifyPassword(row.passwordHash, '01001234567')).toBe(true);
    expect(await verifyPassword(row.passwordHash, 'something-else')).toBe(false);
  });

  it('refuses a phone number that is already registered in the clinic', async () => {
    const { service } = build({ taken: true });
    await expect(
      service.createPatient(actor, { fullName: 'Mona Ali', phone: '01001234567' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a number that is not an Egyptian mobile', async () => {
    const { service } = build();
    await expect(
      service.createPatient(actor, { fullName: 'Mona Ali', phone: '12345678901' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('StaffBookingService.book', () => {
  it('books through the shared booking rules, confirmed at once', async () => {
    const { service, appointments } = build();
    const dto = { patientId: 'p1', doctorId: 'd1', startsAt: '2026-12-10T10:00:00.000Z', kind: 'appointment' as const, complaint: 'Cough' };
    await service.book(actor, dto as never);
    expect(appointments.bookFor).toHaveBeenCalledWith(actor, 'p1', dto, 'confirmed');
  });
});
