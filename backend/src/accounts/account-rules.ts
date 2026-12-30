import type { UserRole } from '../generated/prisma/client';

/** Roles a manager or super-admin can create and manage. The chef-admin also manages super_admin (D-376). */
export const MANAGEABLE_ROLES = ['manager', 'doctor', 'staff', 'marketer', 'lab'] as const;
export type ManageableRole = (typeof MANAGEABLE_ROLES)[number];

/**
 * Which roles an actor may create, edit, disable or reset (D-48, D-139, D-234, D-373).
 * - Super-admin manages every manageable role, managers included.
 * - Chef-admin manages the same roles as super-admin, plus super-admin accounts (ziad, 30 Dec, D-376).
 * - Manager manages doctor, staff, marketer and lab. Managers cannot touch other managers.
 * - Nobody else manages accounts.
 */
export function manageableRolesFor(actorRole: UserRole | undefined): readonly UserRole[] {
  if (actorRole === 'super_admin') {
    return ['manager', 'doctor', 'staff', 'marketer', 'lab'];
  }
  if (actorRole === 'chef_admin') {
    // The chef-admin also creates, views, resets and disables super-admin accounts (ziad, 30 Dec, D-376).
    return ['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'];
  }
  if (actorRole === 'manager') {
    return ['doctor', 'staff', 'marketer', 'lab'];
  }
  return [];
}

export function canManageAccount(actorRole: UserRole | undefined, targetRole: UserRole): boolean {
  return manageableRolesFor(actorRole).includes(targetRole);
}
