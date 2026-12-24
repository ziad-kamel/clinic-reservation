-- Offer types (card 3, final). A type has one specialization, or none for a general type (medicine, and later
-- radiology). General offers carry a price instead of a discount percentage.
--
-- Earlier versions of this migration were applied on some databases, in several shapes: one specialty per type,
-- then a list of specialties with info and an "ask on each offer" flag, plus per-offer specialties. This migration
-- brings any of those shapes to the final one. Every step is guarded, so it is also safe on a fresh database.

-- 1. Tables and indexes, if missing.
CREATE TABLE IF NOT EXISTS "offer_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "name_ar" TEXT,
    "name_en" TEXT,
    "specialty_id" UUID,
    "book_now" BOOLEAN NOT NULL DEFAULT true,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_types_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "offer_types_clinic_id_idx" ON "offer_types"("clinic_id");

-- 2. Columns the final shape needs.
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "specialty_id" UUID;
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "book_now" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "removed_at" TIMESTAMPTZ(3);
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 3. A type takes its names from its specialty when it has none of its own (earlier versions).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offer_types' AND column_name = 'specialty_id') THEN
    UPDATE "offer_types" ot
      SET name_ar = COALESCE(ot.name_ar, s.name_ar), name_en = COALESCE(ot.name_en, s.name_en)
      FROM "specialties" s
      WHERE ot.specialty_id = s.id;
  END IF;
END $$;

-- 4. The one specialty of a type: from its first specialty link, where an earlier version kept a list.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'offer_type_specialties') THEN
    UPDATE "offer_types" ot
      SET specialty_id = (
        SELECT ots.specialty_id FROM "offer_type_specialties" ots
        WHERE ots.offer_type_id = ot.id
        ORDER BY ots.created_at
        LIMIT 1
      )
      WHERE ot.specialty_id IS NULL;
  END IF;
END $$;

-- 5. Names are required. Any type still without a name gets an empty one, so the column can be required.
UPDATE "offer_types" SET name_ar = COALESCE(name_ar, ''), name_en = COALESCE(name_en, '')
  WHERE name_ar IS NULL OR name_en IS NULL;
ALTER TABLE "offer_types" ALTER COLUMN "name_ar" SET NOT NULL;
ALTER TABLE "offer_types" ALTER COLUMN "name_en" SET NOT NULL;

-- 6. Earlier-version columns and tables go. Per-offer specialties and the info text were dropped by decision.
ALTER TABLE "offer_types" DROP COLUMN IF EXISTS "kind";
ALTER TABLE "offer_types" DROP COLUMN IF EXISTS "info_ar";
ALTER TABLE "offer_types" DROP COLUMN IF EXISTS "info_en";
ALTER TABLE "offer_types" DROP COLUMN IF EXISTS "ask_specialty";
DROP TABLE IF EXISTS "offer_specialties";
DROP TABLE IF EXISTS "offer_type_specialties";

-- 7. Offers: the type link, and a price for general offers. A general offer has no discount.
ALTER TABLE "offers" ADD COLUMN IF NOT EXISTS "offer_type_id" UUID;
ALTER TABLE "offers" ADD COLUMN IF NOT EXISTS "price" DECIMAL(10,2);
ALTER TABLE "offers" ALTER COLUMN "discount_percent" DROP NOT NULL;

-- 8. Foreign keys, each added only when missing.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_types_clinic_id_fkey') THEN
    ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_types_specialty_id_fkey') THEN
    ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_offer_type_id_fkey') THEN
    ALTER TABLE "offers" ADD CONSTRAINT "offers_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
