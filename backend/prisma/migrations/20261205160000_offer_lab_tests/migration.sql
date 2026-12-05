-- Lab offers can cover one, several or all lab tests (card 12.13). Existing lab offers keep covering every lab test.
ALTER TABLE "offers" ADD COLUMN "all_lab_tests" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "offer_lab_tests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "offer_id" UUID NOT NULL,
    "lab_test_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offer_lab_tests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "offer_lab_tests_offer_id_lab_test_id_key" ON "offer_lab_tests"("offer_id", "lab_test_id");
CREATE INDEX "offer_lab_tests_clinic_id_idx" ON "offer_lab_tests"("clinic_id");
ALTER TABLE "offer_lab_tests" ADD CONSTRAINT "offer_lab_tests_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "offer_lab_tests" ADD CONSTRAINT "offer_lab_tests_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "offer_lab_tests" ADD CONSTRAINT "offer_lab_tests_lab_test_id_fkey" FOREIGN KEY ("lab_test_id") REFERENCES "lab_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE public.offer_lab_tests ENABLE ROW LEVEL SECURITY;
