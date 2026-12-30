import { canManageAccount, manageableRolesFor } from './account-rules';

describe('account rules', () => {
  it('lets the super-admin manage every manageable role, managers included', () => {
    expect(manageableRolesFor('super_admin')).toEqual([
      'manager',
      'doctor',
      'staff',
      'marketer',
      'lab',
    ]);
    expect(canManageAccount('super_admin', 'manager')).toBe(true);
    expect(canManageAccount('super_admin', 'doctor')).toBe(true);
  });

  it('lets the chef-admin manage the same roles as the super-admin, managers included, and super-admins (ziad, 30 Dec, D-376)', () => {
    expect(manageableRolesFor('chef_admin')).toEqual(['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab']);
    expect(canManageAccount('chef_admin', 'manager')).toBe(true);
    expect(canManageAccount('chef_admin', 'lab')).toBe(true);
    expect(canManageAccount('chef_admin', 'super_admin')).toBe(true);
  });

  it('never lets the chef-admin manage another chef-admin through this API', () => {
    expect(canManageAccount('chef_admin', 'chef_admin')).toBe(false);
  });

  it('keeps super-admins from managing super-admins (D-139)', () => {
    expect(canManageAccount('super_admin', 'super_admin')).toBe(false);
    expect(canManageAccount('manager', 'super_admin')).toBe(false);
  });

  it('lets a manager manage doctor, staff, marketer and lab, but never another manager', () => {
    expect(manageableRolesFor('manager')).toEqual(['doctor', 'staff', 'marketer', 'lab']);
    expect(canManageAccount('manager', 'doctor')).toBe(true);
    expect(canManageAccount('manager', 'staff')).toBe(true);
    expect(canManageAccount('manager', 'marketer')).toBe(true);
    expect(canManageAccount('manager', 'lab')).toBe(true);
    expect(canManageAccount('manager', 'manager')).toBe(false);
  });

  it('lets the super-admin create lab accounts (D-234)', () => {
    expect(canManageAccount('super_admin', 'lab')).toBe(true);
  });

  it('never lets anyone manage a super-admin account through this API', () => {
    expect(canManageAccount('super_admin', 'super_admin')).toBe(false);
    expect(canManageAccount('manager', 'super_admin')).toBe(false);
  });

  it('gives roles other than super-admin and manager no account rights', () => {
    for (const role of ['doctor', 'staff', 'marketer'] as const) {
      expect(manageableRolesFor(role)).toEqual([]);
      expect(canManageAccount(role, 'staff')).toBe(false);
    }
    expect(manageableRolesFor(undefined)).toEqual([]);
  });
});
