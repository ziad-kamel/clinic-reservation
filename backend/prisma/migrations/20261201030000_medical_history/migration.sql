-- CreateTable
CREATE TABLE "medical_history_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "allergies" TEXT NOT NULL DEFAULT '',
    "chronic_conditions" TEXT NOT NULL DEFAULT '',
    "current_medications" TEXT NOT NULL DEFAULT '',
    "past_surgeries" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_history_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "medical_history_versions_clinic_id_patient_id_idx" ON "medical_history_versions"("clinic_id", "patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "medical_history_versions_patient_id_version_key" ON "medical_history_versions"("patient_id", "version");

-- AddForeignKey
ALTER TABLE "medical_history_versions" ADD CONSTRAINT "medical_history_versions_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medical_history_versions" ADD CONSTRAINT "medical_history_versions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Append-only (FR-P6, D-154): versions are never changed or deleted. Same guard as audit_log.
CREATE OR REPLACE FUNCTION public.medical_history_reject_change() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'medical_history_versions is append-only: % is not allowed', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER medical_history_no_update_delete
  BEFORE UPDATE OR DELETE ON public.medical_history_versions
  FOR EACH ROW EXECUTE FUNCTION public.medical_history_reject_change();

CREATE TRIGGER medical_history_no_truncate
  BEFORE TRUNCATE ON public.medical_history_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.medical_history_reject_change();

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.medical_history_versions ENABLE ROW LEVEL SECURITY;
