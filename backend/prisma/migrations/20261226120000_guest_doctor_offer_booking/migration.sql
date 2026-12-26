-- A guest books a doctor offer from the offer card (D-355): the doctor and the working window they pick. The front desk
-- confirms it and books the visit. No patient record is made by the booking itself.
ALTER TABLE public.offer_bookings
  ADD COLUMN doctor_id UUID REFERENCES public.doctors(id) ON DELETE SET NULL,
  ADD COLUMN window_starts_at TIMESTAMPTZ(3),
  ADD COLUMN window_ends_at TIMESTAMPTZ(3),
  ADD CONSTRAINT offer_bookings_window_check CHECK (window_ends_at IS NULL OR window_starts_at IS NULL OR window_ends_at > window_starts_at);
CREATE INDEX offer_bookings_doctor_id_idx ON public.offer_bookings (doctor_id);
