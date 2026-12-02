-- Phase 10 data model (D-205 to D-212): consultations, queue numbers, payments,
-- doctor consultation price and photo, forced password change.

-- AlterTable
ALTER TABLE "appointments" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'appointment',
ADD COLUMN     "queue_date" DATE,
ADD COLUMN     "queue_number" INTEGER;

ALTER TABLE public.appointments ADD CONSTRAINT appointments_kind_check CHECK (kind IN ('appointment', 'consultation'));

-- AlterTable
ALTER TABLE "doctors" ADD COLUMN     "consultation_price" DECIMAL(10,2),
ADD COLUMN     "photo_path" TEXT;

ALTER TABLE public.doctors ADD CONSTRAINT doctors_consultation_price_check CHECK (consultation_price IS NULL OR consultation_price >= 0);

-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "amount_paid" DECIMAL(10,2) NOT NULL,
    "change_given" DECIMAL(10,2) NOT NULL,
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_appointment_id_key" ON "payments"("appointment_id");

-- CreateIndex
CREATE INDEX "payments_clinic_id_created_at_idx" ON "payments"("clinic_id", "created_at");

ALTER TABLE public.payments ADD CONSTRAINT payments_amounts_check CHECK (amount_paid >= 0 AND change_given >= 0);

-- Queue numbers are unique per doctor per clinic day (D-206).
-- Rows without a queue number (none yet) are not constrained by NULLs.
CREATE UNIQUE INDEX "appointments_doctor_id_queue_date_queue_number_key" ON "appointments"("doctor_id", "queue_date", "queue_number");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Row level security, as on every other table (the backend enforces access).
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
