-- Lab payments (card 12.5, D-240). One payment per lab booking, covering the full final price, as for visits (D-207).
-- Recorded at the front desk or on the lab screen. A patient's own lab booking stays unpaid until staff record it.

CREATE TABLE "lab_payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "lab_booking_id" UUID NOT NULL,
    "amount_paid" DECIMAL(10,2) NOT NULL,
    "change_given" DECIMAL(10,2) NOT NULL,
    "recorded_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_payments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lab_payments_lab_booking_id_key" ON "lab_payments"("lab_booking_id");
CREATE INDEX "lab_payments_clinic_id_created_at_idx" ON "lab_payments"("clinic_id", "created_at");

ALTER TABLE "lab_payments" ADD CONSTRAINT "lab_payments_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lab_payments" ADD CONSTRAINT "lab_payments_lab_booking_id_fkey" FOREIGN KEY ("lab_booking_id") REFERENCES "lab_bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public.lab_payments ADD CONSTRAINT lab_payments_amounts_check CHECK (amount_paid >= 0 AND change_given >= 0);

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.lab_payments ENABLE ROW LEVEL SECURITY;
