-- Lab-to-lab tests and the lab-to-lab sheet (card 12.11). A test the clinic lab cannot run is marked outsourced.
-- Each booked test keeps that mark, and a note per patient is kept on the booked test for the sheet.
ALTER TABLE "lab_tests" ADD COLUMN "outsourced" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "lab_booking_items" ADD COLUMN "outsourced" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "lab_booking_items" ADD COLUMN "lab_note" VARCHAR(500);
ALTER TABLE public.lab_booking_items ADD CONSTRAINT lab_booking_items_lab_note_length_check CHECK (lab_note IS NULL OR char_length(lab_note) <= 500);
