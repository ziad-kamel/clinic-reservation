import { UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthRequest } from '../auth.types';

function setup(options: {
  isPublic?: boolean;
  cookies?: Record<string, string>;
  sessionType?: string;
  bearer?: string;
  verifyResult?: unknown;
  viewAs?: string;
}) {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(options.isPublic ?? false) };
  const jwt = {
    verifyAsync: options.verifyResult instanceof Error
      ? jest.fn().mockRejectedValue(options.verifyResult)
      : jest.fn().mockResolvedValue(options.verifyResult),
  };
  const config = { getOrThrow: jest.fn().mockReturnValue('x'.repeat(40)) };
  const headers: Record<string, string> = {};
  if (options.sessionType) headers['x-session-type'] = options.sessionType;
  if (options.bearer) headers.authorization = `Bearer ${options.bearer}`;
  if (options.viewAs) headers['x-view-as-role'] = options.viewAs;
  const request = { cookies: options.cookies ?? {}, headers } as unknown as AuthRequest;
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
    const { guard, context } = setup({ sessionType: 'staff' });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses an invalid or expired token', async () => {
    const { guard, context } = setup({
      sessionType: 'staff',
      cookies: { staff_access_token: 'bad' },
      verifyResult: new Error('expired'),
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the subject from the cookie of the session type named in the header', async () => {
    const { guard, context, request, jwt } = setup({
      sessionType: 'staff',
      cookies: { staff_access_token: 'good' },
      verifyResult: { sub: 'user-1', clinicId: 'clinic-1', subjectType: 'staff', role: 'manager' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('good', expect.any(Object));
    expect(request.user).toEqual({
      subjectType: 'staff',
      subjectId: 'user-1',
      clinicId: 'clinic-1',
      role: 'manager',
      actualRole: 'manager',
    });
  });

  it('ignores the other session type cookie, so signing in elsewhere does not sign this app out', async () => {
    const { guard, context, jwt } = setup({
      sessionType: 'patient',
      cookies: { staff_access_token: 'staff-token' },
      verifyResult: { sub: 'user-1', clinicId: 'clinic-1', subjectType: 'staff' },
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('ignores cookies when the request names no session type', async () => {
    const { guard, context, jwt } = setup({
      cookies: { patient_access_token: 'p', staff_access_token: 's' },
      verifyResult: { sub: 'p-1', clinicId: 'c-1', subjectType: 'patient' },
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('accepts a Bearer header when there is no cookie', async () => {
    const { guard, context, jwt } = setup({
      sessionType: 'patient',
      bearer: 'header-token',
      verifyResult: { sub: 'p-1', clinicId: 'c-1', subjectType: 'patient' },
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('header-token', expect.any(Object));
  });
});

describe('JwtAuthGuard view-as (ziad, 30 Dec)', () => {
  const chefToken = { sub: 'chef-1', clinicId: 'clinic-1', subjectType: 'staff', role: 'chef_admin' };

  it('runs a chef-admin as the role it names in the view-as header', async () => {
    const { guard, context, request } = setup({
      sessionType: 'staff',
      cookies: { staff_access_token: 'good' },
      verifyResult: chefToken,
      viewAs: 'doctor',
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      subjectType: 'staff',
      subjectId: 'chef-1',
      clinicId: 'clinic-1',
      role: 'doctor',
      actualRole: 'chef_admin',
    });
  });

  it('keeps the chef-admin role when no view-as header is sent', async () => {
    const { guard, context, request } = setup({
      sessionType: 'staff',
      cookies: { staff_access_token: 'good' },
      verifyResult: chefToken,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user?.role).toBe('chef_admin');
  });

  it('ignores an unknown or chef-admin view-as role', async () => {
    for (const viewAs of ['nurse', 'chef_admin']) {
      const { guard, context, request } = setup({
        sessionType: 'staff',
        cookies: { staff_access_token: 'good' },
        verifyResult: chefToken,
        viewAs,
      });
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.user?.role).toBe('chef_admin');
    }
  });

  it('never lets any other role switch its view', async () => {
    const { guard, context, request } = setup({
      sessionType: 'staff',
      cookies: { staff_access_token: 'good' },
      verifyResult: { sub: 'user-2', clinicId: 'clinic-1', subjectType: 'staff', role: 'staff' },
      viewAs: 'super_admin',
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user?.role).toBe('staff');
  });
});
