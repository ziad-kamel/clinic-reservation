import { ConflictException, ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { UpdateMedicalHistoryDto } from './dto/medical-history.dto';
import { MedicalHistoryService } from './medical-history.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const ROW_ID = '55555555-5555-4555-8555-555555555555';

const patient: AuthUser = { subjectType: 'patient', subjectId: PATIENT, clinicId: CLINIC };
const staff: AuthUser = { subjectType: 'staff', subjectId: '66666666-6666-4666-8666-666666666666', clinicId: CLINIC, role: 'doctor' };

const input = Object.assign(new UpdateMedicalHistoryDto(), {
  allergies: '  Penicillin  ',
  chronicConditions: '',
  currentMedications: 'Metformin 500 mg',
  pastSurgeries: '',
  notes: 'Asthma in childhood',
});

function build(overrides: { last?: { version: number } | null; create?: jest.Mock; findFirst?: jest.Mock } = {}) {
  const row = { id: ROW_ID, version: 3, createdAt: new Date('2026-12-01T10:00:00Z'), allergies: '', chronicConditions: '', currentMedications: '', pastSurgeries: '', notes: '' };
  const tx = {
    medicalHistoryVersion: {
      findFirst: overrides.findFirst ?? jest.fn().mockResolvedValue(overrides.last === undefined ? { version: 2 } : overrides.last),
      create: overrides.create ?? jest.fn().mockResolvedValue({ ...row, version: 3 }),
    },
  };
  const prisma = {
    ...tx,
    medicalHistoryVersion: tx.medicalHistoryVersion,
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined), recordView: jest.fn().mockResolvedValue(undefined) };
  const service = new MedicalHistoryService(prisma as unknown as PrismaService, audit as unknown as AuditService);
  return { service, prisma, audit, tx };
}

describe('medical history (card 2.2)', () => {
  it('refuses staff, who have no medical history of their own', async () => {
    const { service } = build();
    await expect(service.getCurrent(staff)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.save(staff, input)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a patient who has never saved gets version 0 with empty sections, and nothing is audited', async () => {
    const { service, prisma, audit } = build({ findFirst: jest.fn().mockResolvedValue(null) });
    const result = await service.getCurrent(patient);
    expect(result).toMatchObject({ id: null, version: 0, savedAt: null });
    expect(result.content.allergies).toBe('');
    expect(prisma.medicalHistoryVersion.findFirst).toHaveBeenCalled();
    expect(audit.recordView).not.toHaveBeenCalled();
  });

  it('reading the latest version is audited as a view of that version', async () => {
    const row = { id: ROW_ID, version: 3, createdAt: new Date(), allergies: 'x', chronicConditions: '', currentMedications: '', pastSurgeries: '', notes: '' };
    const { service, audit } = build({ findFirst: jest.fn().mockResolvedValue(row) });
    const result = await service.getCurrent(patient);
    expect(result.version).toBe(3);
    expect(audit.recordView).toHaveBeenCalledWith(patient, 'medical_history_versions', ROW_ID);
  });

  it('a save adds the next version number, trims the text, and is audited as a create', async () => {
    const { service, tx, audit } = build({ last: { version: 2 } });
    const result = await service.save(patient, input);
    const data = tx.medicalHistoryVersion.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ clinicId: CLINIC, patientId: PATIENT, version: 3, allergies: 'Penicillin', chronicConditions: '' });
    expect(audit.record).toHaveBeenCalledWith(patient, 'create', 'medical_history_versions', ROW_ID);
    expect(result.version).toBe(3);
  });

  it("the save transaction waits up to 10 s for a pooled connection, not Prisma's 2 s default (P2028)", async () => {
    const { service, prisma } = build({ last: { version: 2 } });
    await service.save(patient, input);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { maxWait: 10_000, timeout: 15_000 });
  });

  it('the first save is version 1', async () => {
    const { service, tx } = build({ last: null });
    await service.save(patient, input);
    expect(tx.medicalHistoryVersion.create.mock.calls[0][0].data.version).toBe(1);
  });

  it('two saves at the same time: the second is refused as a conflict, and nothing is audited', async () => {
    const clash = Object.assign(new Error('unique'), { code: 'P2002' });
    const { service, audit } = build({ create: jest.fn().mockRejectedValue(clash) });
    await expect(service.save(patient, input)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('medical history validation', () => {
  const dto = (overrides: Record<string, unknown>) =>
    Object.assign(new UpdateMedicalHistoryDto(), { allergies: '', chronicConditions: '', currentMedications: '', pastSurgeries: '', notes: '', ...overrides });

  it('accepts empty sections and text up to 2000 characters', async () => {
    expect(await validate(dto({}))).toHaveLength(0);
    expect(await validate(dto({ notes: 'a'.repeat(2000) }))).toHaveLength(0);
  });

  it('refuses a section longer than 2000 characters', async () => {
    expect((await validate(dto({ notes: 'a'.repeat(2001) }))).length).toBeGreaterThan(0);
  });
});
