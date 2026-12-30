-- Break games switched off by the chef-admin (D-377). Empty means every game is on.
ALTER TABLE "clinics" ADD COLUMN IF NOT EXISTS "break_games_off" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
