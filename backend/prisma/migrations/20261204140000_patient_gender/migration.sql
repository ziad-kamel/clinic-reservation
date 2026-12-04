-- Patient gender (card 12.3). Asked at a lab booking and required there. Null for patients who have not booked a lab test yet.
-- The lab booking keeps the gender it was given with (patient_gender), so a later change to the patient does not alter it.
ALTER TABLE public.patients ADD COLUMN gender TEXT;
ALTER TABLE public.patients ADD CONSTRAINT patients_gender_check CHECK (gender IN ('male', 'female'));

ALTER TABLE public.lab_bookings ADD COLUMN patient_gender TEXT;
ALTER TABLE public.lab_bookings ADD CONSTRAINT lab_bookings_patient_gender_check CHECK (patient_gender IN ('male', 'female'));
