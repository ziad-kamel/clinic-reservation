import { BadRequestException } from '@nestjs/common';
import { AuditService } from './audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const ACTOR_ID = '22222222-2222-4222-8222-222222222222';
const RECORD_ID = '33333333-3333-4333-8333-333333333333';

const staffActor: AuthUser = {
  subjectType: 'staff',
  subjectId: ACTOR_ID,
  clinicId: CLINIC,
  role: 'doctor' as never,
};

function build() {
  // Only create() exists on the mock. If the service ever tried update() or delete(),
  // the test would fail, which keeps the trail append-only in code too.
  const prisma = { auditLog: { create: jest.fn().mockResolvedValue({}) } };
  const service = new AuditService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe('AuditService.record', () => {
  it('appends a row with the actor, their clinic, the action, table and record', async () => {
    const { service, prisma } = build();

    await service.record(staffActor, 'update', 'prescriptions', RECORD_ID);

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        clinicId: CLINIC,
        actorType: 'staff',
        actorId: ACTOR_ID,
        action: 'update',
        tableName: 'prescriptions',
        recordId: RECORD_ID,
      },
    });
  });

  it('stores a null record id when the event is not about one record', async () => {
    const { service, prisma } = build();
    await service.record(staffActor, 'login', 'users');
    expect(prisma.auditLog.create.mock.calls[0][0].data.recordId).toBeNull();
  });

  it('records patients as the actor type too', async () => {
    const { service, prisma } = build();
    const patient: AuthUser = { subjectType: 'patient', subjectId: ACTOR_ID, clinicId: CLINIC };
    await service.record(patient, 'login', 'patients');
    expect(prisma.auditLog.create.mock.calls[0][0].data.actorType).toBe('patient');
  });

  it('refuses a table name that is not a plain identifier', async () => {
    const { service, prisma } = build();
    await expect(service.record(staffActor, 'view', 'users; drop table x')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('refuses a record id that is not a UUID', async () => {
    const { service, prisma } = build();
    await expect(service.record(staffActor, 'view', 'users', 'not-a-uuid')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });
});

describe('AuditService.recordView', () => {
  it('logs a view of one clinical record', async () => {
    const { service, prisma } = build();

    await service.recordView(staffActor, 'medical_history_versions', RECORD_ID);

    expect(prisma.auditLog.create.mock.calls[0][0].data).toMatchObject({
      action: 'view',
      tableName: 'medical_history_versions',
      recordId: RECORD_ID,
    });
  });
});
