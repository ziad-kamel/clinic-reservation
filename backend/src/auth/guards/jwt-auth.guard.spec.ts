import { UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthRequest } from '../auth.types';

function setup(options: { isPublic?: boolean; cookie?: string; bearer?: string; verifyResult?: unknown }) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(options.isPublic ?? false) };
  const jwt = {
    verifyAsync: options.verifyResult instanceof Error
      ? jest.fn().mockRejectedValue(options.verifyResult)
      : jest.fn().mockResolvedValue(options.verifyResult),
  };
  const config = { getOrThrow: jest.fn().mockReturnValue('x'.repeat(40)) };
  const request = {
    cookies: options.cookie ? { access_token: options.cookie } : {},
    headers: options.bearer ? { authorization: `Bearer ${options.bearer}` } : {},
  } as unknown as AuthRequest;
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  };
  const guard = new JwtAuthGuard(reflector as never, jwt as never, config as never);
  return { guard, request, context: context as never, jwt };
}

describe('JwtAuthGuard', () => {
  it('lets public routes through without a token', async () => {
    const { guard, context } = setup({ isPublic: true });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('refuses a request with no token', async () => {
    const { guard, context } = setup({});
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses an invalid or expired token', async () => {
    const { guard, context } = setup({ cookie: 'bad', verifyResult: new Error('expired') });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the subject from a valid cookie token', async () => {
    const { guard, context, request } = setup({
      cookie: 'good',
      verifyResult: { sub: 'user-1', clinicId: 'clinic-1', subjectType: 'staff', role: 'manager' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      subjectType: 'staff',
      subjectId: 'user-1',
      clinicId: 'clinic-1',
      role: 'manager',
    });
  });

  it('accepts a Bearer header when there is no cookie', async () => {
    const { guard, context, jwt } = setup({
      bearer: 'header-token',
      verifyResult: { sub: 'p-1', clinicId: 'c-1', subjectType: 'patient' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('header-token', expect.any(Object));
  });
});
