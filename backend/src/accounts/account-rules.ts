import type { UserRole } from '../generated/prisma/client';

/** Roles the account screens can create and manage. super_admin is never created or changed here. */
export const MANAGEABLE_ROLES = ['manager', 'doctor', 'staff', 'marketer'] as const;
export type ManageableRole = (typeof MANAGEABLE_ROLES)[number];

/**
 * Which roles an actor may create, edit, disable or reset (D-48, D-139).
 * - Super-admin manages every manageable role, managers included.
 * - Manager manages doctor, staff and marketer. Managers cannot touch other managers.
 * - Nobody else manages accounts.
 */
export function manageableRolesFor(actorRole: UserRole | undefined): readonly ManageableRole[] {
  if (actorRole === 'super_admin') {
    return ['manager', 'doctor', 'staff', 'marketer'];
  }
  if (actorRole === 'manager') {
    return ['doctor', 'staff', 'marketer'];
  }
  return [];
}

export function canManageAccount(actorRole: UserRole | undefined, targetRole: UserRole): boolean {
  return (manageableRolesFor(actorRole) as readonly UserRole[]).includes(targetRole);
}
