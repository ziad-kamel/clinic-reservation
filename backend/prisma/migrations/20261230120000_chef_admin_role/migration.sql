-- Chef-admin role. One account, added by hand in the database (ziad, 30 Dec). It has every super-admin right
-- and may manage the manager, doctor, staff, marketer and lab accounts. The role is never created through the API.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'chef_admin';
