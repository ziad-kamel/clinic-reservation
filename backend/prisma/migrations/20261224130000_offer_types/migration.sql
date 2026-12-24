-- Offer types (card 3): the kinds of offer the marketer runs. Each has a name and info. A doctor visit type lists
-- the specialties it covers (offer_type_specialties); a medicine type lists none. Book now is the per-type toggle.
-- Soft delete: removed_at is set, so offers that used the type keep their record.
CREATE TABLE "offer_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "info_ar" TEXT NOT NULL DEFAULT '',
    "info_en" TEXT NOT NULL DEFAULT '',
    "book_now" BOOLEAN NOT NULL DEFAULT true,
    "ask_specialty" BOOLEAN NOT NULL DEFAULT false,
    "removed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "offer_types_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "offer_type_specialties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_type_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_type_specialties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "offer_specialties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_id" UUID NOT NULL,
    "specialty_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_specialties_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offer_types_clinic_id_idx" ON "offer_types"("clinic_id");
CREATE UNIQUE INDEX "offer_type_specialties_offer_type_id_specialty_id_key" ON "offer_type_specialties"("offer_type_id", "specialty_id");
CREATE INDEX "offer_type_specialties_clinic_id_idx" ON "offer_type_specialties"("clinic_id");
CREATE UNIQUE INDEX "offer_specialties_offer_id_specialty_id_key" ON "offer_specialties"("offer_id", "specialty_id");
CREATE INDEX "offer_specialties_clinic_id_idx" ON "offer_specialties"("clinic_id");

-- AddForeignKey
ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "offer_type_specialties" ADD CONSTRAINT "offer_type_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "offer_specialties" ADD CONSTRAINT "offer_specialties_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- An offer may point at its offer type. Older offers keep none.
ALTER TABLE "offers" ADD COLUMN "offer_type_id" UUID;
ALTER TABLE "offers" ADD CONSTRAINT "offers_offer_type_id_fkey" FOREIGN KEY ("offer_type_id") REFERENCES "offer_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
