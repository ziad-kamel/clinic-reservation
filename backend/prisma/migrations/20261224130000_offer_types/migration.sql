-- Offer types (card 3): the kinds of offer the marketer runs. An appointment type is one doctor specialty and
-- has a Book now toggle; a medicine type has its own names and never gets Book now yet.
CREATE TABLE "offer_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "specialty_id" UUID,
    "name_ar" TEXT,
    "name_en" TEXT,
    "book_now" BOOLEAN NOT NULL DEFAULT true,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "offer_types_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offer_types_clinic_id_idx" ON "offer_types"("clinic_id");

-- AddForeignKey
ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- An offer may point at its offer type. Older offers keep none.
ALTER TABLE "offers" ADD COLUMN "offer_type_id" UUID;
ALTER TABLE "offers" ADD CONSTRAINT "offers_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
