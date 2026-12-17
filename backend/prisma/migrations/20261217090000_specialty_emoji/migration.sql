-- Specialty emoji (D-301): one optional emoji stored with each specialty, shown beside its name at the front desk.
-- Existing rows get the emoji the desk used to pick from the English name, so current data looks the same.
-- Rows that match no pattern stay empty and show the default stethoscope.
ALTER TABLE "specialties" ADD COLUMN "emoji" TEXT;

UPDATE "specialties" SET "emoji" = (CASE
  WHEN "name_en" ~* 'cardio|heart' THEN '❤️'
  WHEN "name_en" ~* 'dent' THEN '🦷'
  WHEN "name_en" ~* 'eye|ophth' THEN '👁️'
  WHEN "name_en" ~* 'child|pediat' THEN '🧸'
  WHEN "name_en" ~* 'skin|derma' THEN '🧴'
  WHEN "name_en" ~* 'bone|ortho' THEN '🦴'
  WHEN "name_en" ~* 'ear|nose|ent\y' THEN '👂'
  WHEN "name_en" ~* 'lab' THEN '🧪'
  WHEN "name_en" ~* 'pregnan|obst|gyn|women' THEN '🤰'
  WHEN "name_en" ~* 'brain|neuro' THEN '🧠'
  WHEN "name_en" ~* 'stomach|digest|gastro|liver' THEN '🫃'
END)
WHERE "emoji" IS NULL;
