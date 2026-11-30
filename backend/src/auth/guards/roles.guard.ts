import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../../generated/prisma/client';
import { ROLES_KEY } from '../auth.constants';
import type { AuthRequest } from '../auth.types';

/**
 * Runs after JwtAuthGuard. A route with @Roles(...) accepts only staff whose role
 * is listed. Routes without @Roles(...) are open to any signed-in subject.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthRequest>().user;
    if (user?.subjectType === 'staff' && user.role && required.includes(user.role)) {
      return true;
    }
    throw new ForbiddenException('Your role cannot access this resource');
  }
}
