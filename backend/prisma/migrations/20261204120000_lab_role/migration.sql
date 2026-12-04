-- Lab role (card 12.1, D-234). Lab accounts are created by an admin. Only this role opens the lab dashboard.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'lab';
