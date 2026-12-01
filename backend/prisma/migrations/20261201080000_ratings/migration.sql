-- CreateTable
CREATE TABLE "ratings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "appointment_id" UUID NOT NULL,
    "stars" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ratings_appointment_id_key" ON "ratings"("appointment_id");

-- CreateIndex
CREATE INDEX "ratings_clinic_id_patient_id_idx" ON "ratings"("clinic_id", "patient_id");

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Stars are 1 to 5 (FR-P11).
ALTER TABLE public.ratings ADD CONSTRAINT ratings_stars_check CHECK (stars BETWEEN 1 AND 5);

-- Only a completed visit can be rated, and only by the patient who attended it (BR-7, FR-P12).
CREATE OR REPLACE FUNCTION public.ratings_guard_insert() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = NEW.appointment_id
      AND a.clinic_id = NEW.clinic_id
      AND a.patient_id = NEW.patient_id
      AND a.status = 'completed'
  ) THEN
    RAISE EXCEPTION 'only a completed visit of this patient can be rated' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ratings_guard_insert_trigger
  BEFORE INSERT ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.ratings_guard_insert();

-- Ratings are never changed or deleted (FR-P12).
CREATE OR REPLACE FUNCTION public.ratings_immutable() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'ratings cannot be changed or deleted' USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER ratings_immutable_trigger
  BEFORE UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.ratings_immutable();

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
