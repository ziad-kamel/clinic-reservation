-- Lab test booking (card 12.2, D-235, D-236). Lab tests are a catalog the lab manages (card 12.8).
-- A lab booking has one row per test. Each item keeps its own offer and its own foreign key (D-193), so a lab offer
-- never touches the appointment offer column.

CREATE TABLE "lab_tests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lab_tests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lab_tests_clinic_id_active_idx" ON "lab_tests"("clinic_id", "active");

ALTER TABLE "lab_tests" ADD CONSTRAINT "lab_tests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "lab_bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "final_price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lab_bookings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lab_bookings_clinic_id_created_at_idx" ON "lab_bookings"("clinic_id", "created_at");
CREATE INDEX "lab_bookings_patient_id_created_at_idx" ON "lab_bookings"("patient_id", "created_at");

ALTER TABLE "lab_bookings" ADD CONSTRAINT "lab_bookings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lab_bookings" ADD CONSTRAINT "lab_bookings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Business rules: the source is desk or patient, and the price cannot be negative.
ALTER TABLE public.lab_bookings ADD CONSTRAINT lab_bookings_source_check CHECK (source IN ('desk', 'patient'));
ALTER TABLE public.lab_bookings ADD CONSTRAINT lab_bookings_final_price_check CHECK (final_price >= 0);
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_price_check CHECK (price >= 0);

CREATE TABLE "lab_booking_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_id" UUID NOT NULL,
    "lab_test_id" UUID NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "price_snapshot" DECIMAL(10,2) NOT NULL,
    "type_discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "offer_id" UUID,
    "offer_discount_percent" DECIMAL(5,2),
    "final_price" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "lab_booking_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "lab_booking_items_booking_id_idx" ON "lab_booking_items"("booking_id");

ALTER TABLE "lab_booking_items" ADD CONSTRAINT "lab_booking_items_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "lab_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_booking_items" ADD CONSTRAINT "lab_booking_items_lab_test_id_fkey" FOREIGN KEY ("lab_test_id") REFERENCES "lab_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lab_booking_items" ADD CONSTRAINT "lab_booking_items_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public.lab_booking_items ADD CONSTRAINT lab_booking_items_final_price_check CHECK (final_price >= 0);

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.lab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_booking_items ENABLE ROW LEVEL SECURITY;
