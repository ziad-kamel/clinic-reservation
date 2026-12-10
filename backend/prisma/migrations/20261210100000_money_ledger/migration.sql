-- Money ledger and data model (card 14.1, D-256 to D-258).
-- Money in and money out entries, a visit fee saved on each visit, and a lock for paid doctor paychecks.
-- Front-desk patient payments and lab payments stay in their own tables (payments, lab_payments); the reports
-- read them together with the entries here, so nothing is recorded twice.

-- 1. The doctor fee of a visit, saved when the visit is completed (D-257).
ALTER TABLE "appointments" ADD COLUMN "doctor_fee" DECIMAL(10,2);
ALTER TABLE public.appointments ADD CONSTRAINT appointments_doctor_fee_check CHECK (doctor_fee IS NULL OR doctor_fee >= 0);

-- Visits completed before this migration: the fee is the price the visit was booked at.
UPDATE "appointments" SET "doctor_fee" = "price_snapshot" WHERE "status" = 'completed' AND "doctor_fee" IS NULL;

-- The fee is set once, on completion, from the booking price snapshot. It never changes after that, so a later
-- change of the doctor's price, or of the patient's discount, does not change an old paycheck.
CREATE OR REPLACE FUNCTION public.appointments_set_doctor_fee() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.doctor_fee IS NOT NULL AND NEW.doctor_fee IS DISTINCT FROM OLD.doctor_fee THEN
    RAISE EXCEPTION 'the doctor fee of a visit cannot be changed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.status = 'completed' AND NEW.doctor_fee IS NULL THEN
    NEW.doctor_fee := NEW.price_snapshot;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER appointments_set_doctor_fee_trigger
  BEFORE INSERT OR UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.appointments_set_doctor_fee();

-- 2. The money ledger (D-256). One row per money in or money out entry.
CREATE TABLE "money_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "direction" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "entry_date" DATE NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT,
    "related_user_id" UUID,
    "visit_count" INTEGER,
    "created_by_user_id" UUID NOT NULL,
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "locked_at" TIMESTAMPTZ(3),
    "locked_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "money_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "money_entries_clinic_id_entry_date_idx" ON "money_entries"("clinic_id", "entry_date");
CREATE INDEX "money_entries_clinic_id_direction_entry_date_idx" ON "money_entries"("clinic_id", "direction", "entry_date");

ALTER TABLE "money_entries" ADD CONSTRAINT "money_entries_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Money in: only other income is typed in here. Front-desk patient payments and lab payments are read from
-- their own tables. Money out: the reasons ziad listed (D-256). A patient settlement is not defined yet, so it is not a category.
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_category_check CHECK (
  (direction = 'in' AND category IN ('other_income'))
  OR (direction = 'out' AND category IN (
    'doctor_paycheck', 'clinic_essentials', 'utilities', 'rent', 'staff_salary_or_advance',
    'medicine_supplies', 'lab_supplies', 'equipment_repair', 'refund_to_patient',
    'taxes_insurance_licences', 'other'
  ))
);
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_direction_check CHECK (direction IN ('in', 'out'));
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_amount_check CHECK (amount > 0);
-- "Other" money out needs a written reason (D-256).
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_other_reason_check CHECK (
  category <> 'other' OR (reason IS NOT NULL AND btrim(reason) <> '')
);
-- A doctor paycheck names the doctor and the number of visits it covers (D-258).
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_paycheck_check CHECK (
  category <> 'doctor_paycheck' OR (related_user_id IS NOT NULL AND visit_count IS NOT NULL AND visit_count >= 0)
);
-- A lock is only for a doctor paycheck, and it always carries who locked it and when.
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_lock_check CHECK (
  (is_locked = false AND locked_at IS NULL AND locked_by_user_id IS NULL)
  OR (is_locked = true AND locked_at IS NOT NULL AND locked_by_user_id IS NOT NULL AND category = 'doctor_paycheck')
);

-- One doctor paycheck per doctor per clinic day, so a paycheck cannot be paid twice (D-258).
CREATE UNIQUE INDEX "money_entries_doctor_paycheck_per_day_key"
  ON "money_entries"("clinic_id", "related_user_id", "entry_date")
  WHERE "category" = 'doctor_paycheck';

-- A locked row is never changed or deleted. Unlocked rows can still be corrected or removed (for example a
-- wrong amount typed by mistake); the app writes an audit entry for each change.
CREATE OR REPLACE FUNCTION public.money_entries_guard() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.is_locked THEN
    RAISE EXCEPTION 'a paid paycheck is locked and cannot be changed or deleted' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER money_entries_guard_trigger
  BEFORE UPDATE OR DELETE ON public.money_entries
  FOR EACH ROW EXECUTE FUNCTION public.money_entries_guard();

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.money_entries ENABLE ROW LEVEL SECURITY;
