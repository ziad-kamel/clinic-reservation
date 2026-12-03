-- Organization name rule (card 11.7, D-219). A patient type can require an organization name.
-- Company and business require it now. The rule is general, so a future type can require it with the flag.

-- AlterTable
ALTER TABLE "patient_types" ADD COLUMN "requires_organization_name" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "patients" ADD COLUMN "organization_name" TEXT;

ALTER TABLE public.patients ADD CONSTRAINT patients_organization_name_check CHECK (organization_name IS NULL OR char_length(organization_name) BETWEEN 1 AND 120);

-- Existing company and business types require an organization name.
UPDATE "patient_types" SET "requires_organization_name" = true WHERE "code" IN ('company', 'business');
