import { BadRequestException, ConflictException } from '@nestjs/common';
import { validate } from 'class-validator';
import { AuthService } from './auth.service';
import { PatientRegisterDto } from './dto/patient-register.dto';
import type { PrismaService } from '../prisma/prisma.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const NORMAL_TYPE = '33333333-3333-4333-8333-333333333333';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const SECRET = 'x'.repeat(40);

function build(overrides: Record<string, unknown> = {}) {
  const prisma = {
    patientType: { findFirst: jest.fn().mockResolvedValue({ id: NORMAL_TYPE }) },
    patient: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: PATIENT, fullName: 'Sara Ali', clinicId: CLINIC }),
    },
    refreshToken: { create: jest.fn().mockResolvedValue({}) },
    ...overrides,
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
  const config = { getOrThrow: jest.fn().mockReturnValue(SECRET) };
  const service = new AuthService(prisma as unknown as PrismaService, jwt as never, config as never);
  return { service, prisma };
}

const input = {
  clinicId: CLINIC,
  fullName: '  Sara Ali ',
  phone: '010 0123 4567',
  password: 'long-enough-password',
  consentWhatsapp: true,
};

describe('patient self-registration (card 2.1)', () => {
  it('creates the patient with the normal type, the normalised phone and a hashed password', async () => {
    const { service, prisma } = build();
    const result = await service.registerPatient(input);

    expect(prisma.patient.create).toHaveBeenCalledTimes(1);
    const data = prisma.patient.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      clinicId: CLINIC,
      patientTypeId: NORMAL_TYPE,
      phone: '+201001234567',
      fullName: 'Sara Ali',
      consentWhatsapp: true,
    });
    expect(data.passwordHash).toMatch(/^\$argon2id\$/);
    expect(data.passwordHash).not.toContain('long-enough-password');
    expect(result.session.accessToken).toBe('access-token');
  });

  it('refuses a phone number that is already registered in the clinic', async () => {
    const { service, prisma } = build({
      patient: { findUnique: jest.fn().mockResolvedValue({ id: PATIENT }), create: jest.fn() },
    });
    await expect(service.registerPatient(input)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.patient.create).not.toHaveBeenCalled();
  });

  it('turns a unique-index clash from two sign-ups at once into a conflict', async () => {
    const clash = Object.assign(new Error('unique'), { code: 'P2002' });
    const { service } = build({
      patient: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockRejectedValue(clash) },
    });
    await expect(service.registerPatient(input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a phone number that is not an Egyptian mobile', async () => {
    const { service, prisma } = build();
    await expect(service.registerPatient({ ...input, phone: '0212345678' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.patient.create).not.toHaveBeenCalled();
  });
});

describe('patient register validation (card 2.1, D-152)', () => {
  const dto = (overrides: Record<string, unknown>) =>
    Object.assign(new PatientRegisterDto(), { ...input, ...overrides });

  it('accepts a valid sign-up', async () => {
    expect(await validate(dto({}))).toHaveLength(0);
  });

  it('refuses a password shorter than 8 characters', async () => {
    expect((await validate(dto({ password: 'short7!' }))).length).toBeGreaterThan(0);
  });

  it('refuses a name that is too short', async () => {
    expect((await validate(dto({ fullName: 'A' }))).length).toBeGreaterThan(0);
  });

  it('refuses a consent value that is not a boolean', async () => {
    expect((await validate(dto({ consentWhatsapp: 'yes' }))).length).toBeGreaterThan(0);
  });
});
