import { UnauthorizedException } from '@nestjs/common';
import { hashPassword } from './password';
import { AuthService } from './auth.service';
import { hashRefreshToken } from './tokens';
import type { PrismaService } from '../prisma/prisma.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const PASSWORD = 'correct-horse-battery';
const SECRET = 'x'.repeat(40);

function build(prismaOverrides: Record<string, unknown> = {}) {
  const prisma = {
    user: { findUnique: jest.fn() },
    patient: { findUnique: jest.fn() },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...prismaOverrides,
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };
  const config = { getOrThrow: jest.fn().mockReturnValue(SECRET) };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    jwt as never,
    config as never,
  );
  return { service, prisma, jwt };
}

async function staffUser(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    clinicId: CLINIC,
    email: 'admin@clinic.local',
    fullName: 'Super Admin',
    role: 'super_admin',
    isActive: true,
    passwordHash: await hashPassword(PASSWORD),
    ...overrides,
  };
}

describe('AuthService: staff login', () => {
  it('issues tokens and stores only a hash of the refresh token', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue(await staffUser());

    const result = await service.loginStaff({
      clinicId: CLINIC,
      email: 'admin@clinic.local',
      password: PASSWORD,
    });

    expect(result.session.accessToken).toBe('access-token');
    const created = prisma.refreshToken.create.mock.calls[0][0].data;
    expect(created.tokenHash).toBe(hashRefreshToken(result.session.refreshToken));
    expect(created.tokenHash).not.toBe(result.session.refreshToken);
  });

  it('refuses a wrong password', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue(await staffUser());
    await expect(
      service.loginStaff({ clinicId: CLINIC, email: 'admin@clinic.local', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a disabled account even with the right password', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue(await staffUser({ isActive: false }));
    await expect(
      service.loginStaff({ clinicId: CLINIC, email: 'admin@clinic.local', password: PASSWORD }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('refuses an unknown email with the same error', async () => {
    const { service, prisma } = build();
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.loginStaff({ clinicId: CLINIC, email: 'nobody@clinic.local', password: PASSWORD }),
    ).rejects.toThrow('Invalid credentials');
  });
});

describe('AuthService: refresh token rotation', () => {
  const liveRecord = (overrides: Record<string, unknown> = {}) => ({
    id: '33333333-3333-4333-8333-333333333333',
    clinicId: CLINIC,
    subjectType: 'staff',
    subjectId: USER_ID,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  });

  it('revokes the old token and issues a new pair', async () => {
    const { service, prisma } = build();
    prisma.refreshToken.findUnique.mockResolvedValue(liveRecord());
    prisma.user.findUnique.mockResolvedValue(await staffUser());

    const session = await service.refresh('old-token');

    expect(session.refreshToken).not.toBe('old-token');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ revokedAt: null }) }),
    );
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('ends every session of the subject when a rotated token is reused', async () => {
    const { service, prisma } = build();
    prisma.refreshToken.findUnique.mockResolvedValue(liveRecord({ revokedAt: new Date() }));

    await expect(service.refresh('stolen-token')).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { subjectType: 'staff', subjectId: USER_ID, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('treats a lost rotation race as reuse', async () => {
    const { service, prisma } = build();
    prisma.refreshToken.findUnique.mockResolvedValue(liveRecord());
    prisma.refreshToken.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 2 });

    await expect(service.refresh('raced-token')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('refuses an expired token', async () => {
    const { service, prisma } = build();
    prisma.refreshToken.findUnique.mockResolvedValue(liveRecord({ expiresAt: new Date(0) }));
    await expect(service.refresh('expired')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a refresh when the staff account has been disabled', async () => {
    const { service, prisma } = build();
    prisma.refreshToken.findUnique.mockResolvedValue(liveRecord());
    prisma.user.findUnique.mockResolvedValue(await staffUser({ isActive: false }));
    await expect(service.refresh('valid-token')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });

  it('refuses a missing or unknown token', async () => {
    const { service, prisma } = build();
    await expect(service.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
    prisma.refreshToken.findUnique.mockResolvedValue(null);
    await expect(service.refresh('unknown')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});

describe('AuthService: logout', () => {
  it('revokes the presented refresh token', async () => {
    const { service, prisma } = build();
    await service.logout('some-token');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: hashRefreshToken('some-token'), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
