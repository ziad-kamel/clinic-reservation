-- Offer types, final shape (card 3 review). The earlier 20261224130000 was applied in an earlier form on some
-- databases, so this migration brings any earlier state to the final one. Every step is guarded, so it is also
-- safe on a fresh database that already has the final shape.

-- 1. Tables and indexes, if missing.
CREATE TABLE IF NOT EXISTS "offer_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name_ar" TEXT,
    "name_en" TEXT,
    "info_ar" TEXT NOT NULL DEFAULT '',
    "info_en" TEXT NOT NULL DEFAULT '',
    "book_now" BOOLEAN NOT NULL DEFAULT true,
    "ask_specialty" BOOLEAN NOT NULL DEFAULT false,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "offer_types_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "offer_type_specialties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_type_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_type_specialties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "offer_specialties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_specialties_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "offer_types_clinic_id_idx" ON "offer_types"("clinic_id");
CREATE INDEX IF NOT EXISTS "offer_type_specialties_clinic_id_idx" ON "offer_type_specialties"("clinic_id");
CREATE UNIQUE INDEX IF NOT EXISTS "offer_type_specialties_offer_type_id_specialty_id_key" ON "offer_type_specialties"("offer_type_id", "specialty_id");
CREATE INDEX IF NOT EXISTS "offer_specialties_clinic_id_idx" ON "offer_specialties"("clinic_id");
CREATE UNIQUE INDEX IF NOT EXISTS "offer_specialties_offer_id_specialty_id_key" ON "offer_specialties"("offer_id", "specialty_id");

-- 2. Columns added since the first version.
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "info_ar" TEXT NOT NULL DEFAULT '';
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "info_en" TEXT NOT NULL DEFAULT '';
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "ask_specialty" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "offers" ADD COLUMN IF NOT EXISTS "offer_type_id" UUID;

-- 3. Names are required. A type from the first version takes its names from its specialty, when it has one.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offer_types' AND column_name = 'specialty_id') THEN
    UPDATE "offer_types" ot
      SET name_ar = COALESCE(ot.name_ar, s.name_ar), name_en = COALESCE(ot.name_en, s.name_en)
      FROM "specialties" s
      WHERE ot.specialty_id = s.id;
  END IF;
END $$;

UPDATE "offer_types" SET name_ar = COALESCE(name_ar, ''), name_en = COALESCE(name_en, '')
  WHERE name_ar IS NULL OR name_en IS NULL;
ALTER TABLE "offer_types" ALTER COLUMN "name_ar" SET NOT NULL;
ALTER TABLE "offer_types" ALTER COLUMN "name_en" SET NOT NULL;

-- 4. The one specialty of a first-version type becomes a row in offer_type_specialties, then the column goes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offer_types' AND column_name = 'specialty_id') THEN
    INSERT INTO "offer_type_specialties" ("clinic_id", "offer_type_id", "specialty_id")
      SELECT clinic_id, id, specialty_id FROM "offer_types" WHERE specialty_id IS NOT NULL
      ON CONFLICT ("offer_type_id", "specialty_id") DO NOTHING;
    ALTER TABLE "offer_types" DROP COLUMN "specialty_id";
  END IF;
END $$;

-- 5. Foreign keys, each added only when missing.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_types_clinic_id_fkey') THEN
    ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_type_specialties_clinic_id_fkey') THEN
    ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_type_specialties_offer_type_id_fkey') THEN
    ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_type_specialties_specialty_id_fkey') THEN
    ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_specialties_clinic_id_fkey') THEN
    ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_specialties_offer_id_fkey') THEN
    ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_specialties_specialty_id_fkey') THEN
    ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_offer_type_id_fkey') THEN
    ALTER TABLE "offers" ADD CONSTRAINT "offers_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
