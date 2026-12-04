-- What an offer is for (D-231, first step of D-193): a doctor appointment, a lab test or a medicine.
-- Every existing offer is an appointment offer, so the default keeps current behaviour. Only appointment offers apply
-- to a booking (D-233); lab and medicine offers are shown on the patient site and have no price effect yet.
ALTER TABLE public.offers ADD COLUMN target_type TEXT NOT NULL DEFAULT 'appointment';
ALTER TABLE public.offers ADD CONSTRAINT offers_target_type_check CHECK (target_type IN ('appointment', 'lab_test', 'medicine'));
