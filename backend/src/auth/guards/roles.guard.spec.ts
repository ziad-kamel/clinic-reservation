import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import type { AuthRequest } from '../auth.types';

function contextFor(user: AuthRequest['user']): ExecutionContext {
  const request = { user } as AuthRequest;
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function guardRequiring(roles: string[] | undefined): RolesGuard {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(roles) } as unknown as Reflector;
  return new RolesGuard(reflector);
}

const staff = (role: string) => ({
  subjectType: 'staff' as const,
  subjectId: 'id',
  clinicId: 'clinic',
  role: role as never,
});

describe('RolesGuard', () => {
  it('allows a staff member whose role is listed', () => {
    expect(guardRequiring(['super_admin', 'manager']).canActivate(contextFor(staff('manager')))).toBe(true);
  });

  it('refuses a staff member whose role is not listed', () => {
    expect(() => guardRequiring(['super_admin']).canActivate(contextFor(staff('staff')))).toThrow(
      ForbiddenException,
    );
  });

  it('refuses a patient on a staff-only route', () => {
    const patient = { subjectType: 'patient' as const, subjectId: 'id', clinicId: 'clinic' };
    expect(() => guardRequiring(['super_admin']).canActivate(contextFor(patient))).toThrow(
      ForbiddenException,
    );
  });

  it('allows any signed-in subject when the route has no @Roles()', () => {
    const patient = { subjectType: 'patient' as const, subjectId: 'id', clinicId: 'clinic' };
    expect(guardRequiring(undefined).canActivate(contextFor(patient))).toBe(true);
  });
});
