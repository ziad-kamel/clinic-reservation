-- Patient home hero text (26 Dec): one text per language and one colour, set by the manager.
-- Empty means the built-in text and colour stay.
ALTER TABLE "clinics" ADD COLUMN "hero_text_ar" TEXT, ADD COLUMN "hero_text_en" TEXT, ADD COLUMN "hero_text_color" TEXT;
