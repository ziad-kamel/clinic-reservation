-- An offer can be for signed-in patients only (26 Dec, ziad). Guests still see the offer card, but cannot book it.
-- Existing offers keep the default (false), so everyone can book them as before.
ALTER TABLE public.offers
  ADD COLUMN logged_in_only BOOLEAN NOT NULL DEFAULT false;
