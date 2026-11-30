import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../generated/prisma/client';
import { ROLES_KEY } from '../auth.constants';

/** Restricts a route to staff with one of the given roles. */
export const Roles = (...roles: UserRole[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
