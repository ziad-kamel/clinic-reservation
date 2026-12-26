-- The front desk confirms a guest's lab offer booking (D-354, ziad 26 Dec). The guest booking keeps its guest status.
ALTER TABLE public.offer_bookings ADD COLUMN confirmed_at TIMESTAMPTZ(3);
ALTER TABLE public.offer_bookings ADD COLUMN confirmed_by_user_id UUID;
