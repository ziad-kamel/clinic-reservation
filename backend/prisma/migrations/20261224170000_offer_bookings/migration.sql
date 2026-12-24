-- Card 3 (24 Dec): a patient books a general offer (an offer type with no specialization and Book now on).
-- The booking keeps the name and phone, and the offer's title and price at the time. Guests fill in the name and
-- phone; a signed-in patient's record is linked, and staff see these bookings on the Other bookings page.

CREATE TABLE IF NOT EXISTS "offer_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_id" UUID NOT NULL,
    "patient_id" UUID,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "offer_title_ar" TEXT NOT NULL,
    "offer_title_en" TEXT NOT NULL,
    "price_snapshot" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_bookings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "offer_bookings_clinic_id_created_at_idx" ON "offer_bookings"("clinic_id", "created_at");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_bookings_clinic_id_fkey') THEN
    ALTER TABLE "offer_bookings" ADD CONSTRAINT "offer_bookings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_bookings_offer_id_fkey') THEN
    ALTER TABLE "offer_bookings" ADD CONSTRAINT "offer_bookings_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_bookings_patient_id_fkey') THEN
    ALTER TABLE "offer_bookings" ADD CONSTRAINT "offer_bookings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
