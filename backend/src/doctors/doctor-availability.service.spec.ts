import type { AuthUser } from '../auth/auth.types';
import { DoctorAvailabilityService } from './doctor-availability.service';

const admin = { subjectId: 'admin-1', clinicId: 'clinic-1', role: 'super_admin' } as unknown as AuthUser;

function fakes() {
  const prisma = {
    doctor: {
      findFirst: jest.fn().mockResolvedValue({ id: 'doc-9' }),
    },
    doctorSchedule: {
      deleteMany: jest.fn().mockReturnValue('delete'),
      createMany: jest.fn().mockReturnValue('create'),
      findMany: jest.fn().mockResolvedValue([{ weekday: 1, startMinute: 540, endMinute: 1020 }]),
    },
    $transaction: jest.fn().mockResolvedValue(undefined),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new DoctorAvailabilityService(prisma as never, audit as never);
  return { service, prisma, audit };
}

describe('DoctorAvailabilityService: super admin saves a doctor schedule (D-366)', () => {
  it('reloads the chosen doctor schedule, not the admin own', async () => {
    const { service, prisma, audit } = fakes();
    const result = await service.replaceSchedule(
      admin,
      { windows: [{ weekday: 1, startMinute: 540, endMinute: 1020 }] } as never,
      'user-9',
    );
    // Every doctor lookup in the call must be the chosen doctor, including the reload after the save.
    for (const call of prisma.doctor.findFirst.mock.calls) {
      expect(call[0].where).toEqual({ userId: 'user-9', clinicId: 'clinic-1' });
    }
    expect(prisma.doctor.findFirst.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(prisma.doctorSchedule.findMany.mock.calls[0][0].where.doctorId).toBe('doc-9');
    expect(audit.record).toHaveBeenCalledWith(admin, 'update', 'doctor_schedules', 'doc-9');
    expect(result.windows).toHaveLength(1);
  });
});
