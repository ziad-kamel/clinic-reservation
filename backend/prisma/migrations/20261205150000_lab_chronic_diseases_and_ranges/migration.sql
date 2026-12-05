-- Normal ranges by gender and chronic disease fields (card 12.12).
-- A booked test keeps the normal range for a male and for a female patient it had when it was booked, so the report
-- stays the same after the test's range changes. The chronic diseases are a list the lab manages, and each booking
-- keeps the names it was booked with.
ALTER TABLE "lab_booking_items" ADD COLUMN "normal_range_male" TEXT;
ALTER TABLE "lab_booking_items" ADD COLUMN "normal_range_female" TEXT;
ALTER TABLE public.lab_booking_items ADD CONSTRAINT lab_booking_items_normal_range_male_check CHECK (normal_range_male IS NULL OR char_length(btrim(normal_range_male)) BETWEEN 1 AND 100);
ALTER TABLE public.lab_booking_items ADD CONSTRAINT lab_booking_items_normal_range_female_check CHECK (normal_range_female IS NULL OR char_length(btrim(normal_range_female)) BETWEEN 1 AND 100);

CREATE TABLE "lab_chronic_diseases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lab_chronic_diseases_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "lab_chronic_diseases_clinic_id_active_idx" ON "lab_chronic_diseases"("clinic_id", "active");
ALTER TABLE "lab_chronic_diseases" ADD CONSTRAINT "lab_chronic_diseases_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public.lab_chronic_diseases ADD CONSTRAINT lab_chronic_diseases_name_en_check CHECK (char_length(btrim(name_en)) BETWEEN 1 AND 100);
ALTER TABLE public.lab_chronic_diseases ADD CONSTRAINT lab_chronic_diseases_name_ar_check CHECK (char_length(btrim(name_ar)) BETWEEN 1 AND 100);

CREATE TABLE "lab_booking_chronic_diseases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "lab_booking_id" UUID NOT NULL,
    "chronic_disease_id" UUID NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_booking_chronic_diseases_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "lab_booking_chronic_diseases_lab_booking_id_chronic_disease_id_key" ON "lab_booking_chronic_diseases"("lab_booking_id", "chronic_disease_id");
CREATE INDEX "lab_booking_chronic_diseases_clinic_id_idx" ON "lab_booking_chronic_diseases"("clinic_id");
ALTER TABLE "lab_booking_chronic_diseases" ADD CONSTRAINT "lab_booking_chronic_diseases_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lab_booking_chronic_diseases" ADD CONSTRAINT "lab_booking_chronic_diseases_lab_booking_id_fkey" FOREIGN KEY ("lab_booking_id") REFERENCES "lab_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_booking_chronic_diseases" ADD CONSTRAINT "lab_booking_chronic_diseases_chronic_disease_id_fkey" FOREIGN KEY ("chronic_disease_id") REFERENCES "lab_chronic_diseases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public.lab_chronic_diseases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_booking_chronic_diseases ENABLE ROW LEVEL SECURITY;
