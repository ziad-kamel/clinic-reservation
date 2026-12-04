-- Lab staff book tests too (card 12.4). A booking made by the lab role has source 'lab' (D-239).
ALTER TABLE public.lab_bookings DROP CONSTRAINT lab_bookings_source_check;
ALTER TABLE public.lab_bookings ADD CONSTRAINT lab_bookings_source_check CHECK (source IN ('desk', 'patient', 'lab'));
