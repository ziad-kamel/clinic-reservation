-- CreateTable
CREATE TABLE "appointments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "complaint" TEXT NOT NULL,
    "price_snapshot" DECIMAL(10,2) NOT NULL,
    "type_discount_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "offer_discount_percent" DECIMAL(5,2),
    "final_price" DECIMAL(10,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointments_clinic_id_starts_at_idx" ON "appointments"("clinic_id", "starts_at");

-- CreateIndex
CREATE INDEX "appointments_patient_id_starts_at_idx" ON "appointments"("patient_id", "starts_at");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Business rules the schema cannot express (card 2.4).
ALTER TABLE public.appointments ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show'));
ALTER TABLE public.appointments ADD CONSTRAINT appointments_window_check CHECK (ends_at > starts_at);
ALTER TABLE public.appointments ADD CONSTRAINT appointments_price_check
  CHECK (price_snapshot > 0 AND final_price >= 0 AND final_price <= price_snapshot);

-- No double booking (FR-P7, D-157): one doctor cannot have two live bookings whose times overlap.
-- btree_gist lets a plain doctor_id equality sit inside a GiST exclusion constraint.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (doctor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
  WHERE (status <> 'cancelled');

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
