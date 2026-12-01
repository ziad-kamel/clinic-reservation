-- CreateTable
CREATE TABLE "prescriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescription_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "prescription_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "medicine" TEXT,
    "dosage" TEXT,
    "frequency" TEXT,
    "duration" TEXT,
    "free_text" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prescription_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "prescriptions_appointment_id_key" ON "prescriptions"("appointment_id");

-- CreateIndex
CREATE INDEX "prescriptions_clinic_id_patient_id_idx" ON "prescriptions"("clinic_id", "patient_id");

-- CreateIndex
CREATE INDEX "prescription_items_prescription_id_position_idx" ON "prescription_items"("prescription_id", "position");

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_items" ADD CONSTRAINT "prescription_items_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "prescriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Line rules (card 4.2): a line is either a structured medicine or free text, never both.
ALTER TABLE public.prescription_items ADD CONSTRAINT prescription_items_kind_check
  CHECK (kind IN ('structured', 'free_text'));
ALTER TABLE public.prescription_items ADD CONSTRAINT prescription_items_content_check
  CHECK (
    (kind = 'structured' AND medicine IS NOT NULL AND free_text IS NULL)
    OR (kind = 'free_text' AND free_text IS NOT NULL AND medicine IS NULL)
  );

-- 24-hour lock (FR-D7, BR-10, BR-11, D-175). The author may change a prescription for 24 hours after it was
-- written. After that the row and its lines are read-only. A prescription is never deleted.
CREATE OR REPLACE FUNCTION public.prescriptions_guard() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'prescriptions are never deleted' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF now() > OLD.created_at + interval '24 hours' THEN
    RAISE EXCEPTION 'prescription is locked 24 hours after it was written' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER prescriptions_guard_update_delete
  BEFORE UPDATE OR DELETE ON public.prescriptions
  FOR EACH ROW EXECUTE FUNCTION public.prescriptions_guard();

CREATE OR REPLACE FUNCTION public.prescriptions_reject_truncate() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'prescriptions are never truncated' USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER prescriptions_no_truncate
  BEFORE TRUNCATE ON public.prescriptions
  FOR EACH STATEMENT EXECUTE FUNCTION public.prescriptions_reject_truncate();

-- Lines can change only while their prescription is inside the 24-hour window (D-175).
-- Lines are replaced as a set on an edit, so DELETE is allowed here, but only inside the window.
CREATE OR REPLACE FUNCTION public.prescription_items_guard() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  parent_created_at TIMESTAMPTZ;
BEGIN
  SELECT p.created_at INTO parent_created_at
    FROM public.prescriptions p
    WHERE p.id = COALESCE(NEW.prescription_id, OLD.prescription_id);
  IF parent_created_at IS NULL OR now() > parent_created_at + interval '24 hours' THEN
    RAISE EXCEPTION 'prescription lines are locked 24 hours after the prescription was written'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER prescription_items_guard_change
  BEFORE INSERT OR UPDATE OR DELETE ON public.prescription_items
  FOR EACH ROW EXECUTE FUNCTION public.prescription_items_guard();

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_items ENABLE ROW LEVEL SECURITY;
