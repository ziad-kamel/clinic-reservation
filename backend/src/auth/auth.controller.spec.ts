import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import type { AuthRequest } from './auth.types';

function setup() {
  const auth = {
    loginStaff: jest.fn().mockResolvedValue({
      session: { accessToken: 'staff-access', refreshToken: 'staff-refresh' },
      user: { id: 'u-1', fullName: 'Dr', role: 'doctor', clinicId: 'c-1' },
    }),
    loginPatient: jest.fn().mockResolvedValue({
      session: { accessToken: 'patient-access', refreshToken: 'patient-refresh' },
      patient: { id: 'p-1', fullName: 'Patient', clinicId: 'c-1' },
    }),
    refresh: jest.fn().mockResolvedValue({ accessToken: 'new-access', refreshToken: 'new-refresh' }),
    logout: jest.fn().mockResolvedValue(undefined),
  };
  const config = { get: jest.fn().mockReturnValue(undefined) };
  const res = { cookie: jest.fn(), clearCookie: jest.fn() };
  const controller = new AuthController(auth as never, config as never);
  const request = (headers: Record<string, string>, cookies: Record<string, string> = {}) =>
    ({ headers, cookies }) as unknown as AuthRequest;
  return { controller, auth, res: res as never, resMock: res, request };
}

describe('AuthController session cookies (D-181)', () => {
  it('staff login sets only the staff cookies', async () => {
    const { controller, res, resMock } = setup();
    await controller.staffLogin({ clinicId: 'c-1', email: 'a@b.c', password: 'pw' } as never, res);
    const names = resMock.cookie.mock.calls.map((call: unknown[]) => call[0]);
    expect(names).toEqual(['staff_access_token', 'staff_refresh_token']);
    expect(resMock.cookie.mock.calls[0][1]).toBe('staff-access');
    expect(resMock.cookie.mock.calls[1][1]).toBe('staff-refresh');
  });

  it('patient login sets only the patient cookies', async () => {
    const { controller, res, resMock } = setup();
    await controller.patientLogin({ clinicId: 'c-1', phone: '01000000000', password: 'pw' } as never, res);
    const names = resMock.cookie.mock.calls.map((call: unknown[]) => call[0]);
    expect(names).toEqual(['patient_access_token', 'patient_refresh_token']);
  });

  it('refresh reads and renews the cookies of the session type named in the header', async () => {
    const { controller, auth, res, resMock, request } = setup();
    await controller.refresh(
      request({ 'x-session-type': 'patient' }, { patient_refresh_token: 'old', staff_refresh_token: 'other' }),
      res,
    );
    expect(auth.refresh).toHaveBeenCalledWith('old');
    const names = resMock.cookie.mock.calls.map((call: unknown[]) => call[0]);
    expect(names).toEqual(['patient_access_token', 'patient_refresh_token']);
  });

  it('refresh without a session type is refused and touches nothing', async () => {
    const { controller, auth, res, request } = setup();
    await expect(controller.refresh(request({}, { staff_refresh_token: 'x' }), res)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(auth.refresh).not.toHaveBeenCalled();
  });

  it('logout revokes and clears only the caller session', async () => {
    const { controller, auth, res, resMock, request } = setup();
    await controller.logout(request({ 'x-session-type': 'staff' }, { staff_refresh_token: 'mine' }), res);
    expect(auth.logout).toHaveBeenCalledWith('mine');
    const cleared = resMock.clearCookie.mock.calls.map((call: unknown[]) => call[0]);
    expect(cleared).toEqual(['staff_access_token', 'staff_refresh_token']);
  });

  it('logout without a session type leaves every cookie alone', async () => {
    const { controller, auth, res, resMock, request } = setup();
    await controller.logout(request({}, { staff_refresh_token: 'x' }), res);
    expect(auth.logout).not.toHaveBeenCalled();
    expect(resMock.clearCookie).not.toHaveBeenCalled();
  });
});
