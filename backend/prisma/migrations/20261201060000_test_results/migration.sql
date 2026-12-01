-- CreateTable
CREATE TABLE "test_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "appointment_id" UUID,
    "uploaded_by_user_id" UUID NOT NULL,
    "storage_path" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "test_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "test_results_storage_path_key" ON "test_results"("storage_path");

-- CreateIndex
CREATE INDEX "test_results_clinic_id_patient_id_idx" ON "test_results"("clinic_id", "patient_id");

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Business rules (card 3.4): only the three allowed types, and at most 10 MB.
ALTER TABLE public.test_results ADD CONSTRAINT test_results_mime_check
  CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png'));
ALTER TABLE public.test_results ADD CONSTRAINT test_results_size_check
  CHECK (size_bytes > 0 AND size_bytes <= 10485760);

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;
