-- Clinic hero picture (card 1): one optional picture per clinic, uploaded by the manager.
-- Empty means the patient home keeps its gradient.
ALTER TABLE "clinics" ADD COLUMN "hero_image_path" TEXT;
