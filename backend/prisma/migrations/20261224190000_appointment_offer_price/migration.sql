-- A fixed-price offer replaces the doctor price for that visit (D-337, ziad 24 Dec). The price can be higher than the
-- doctor's price, so the old rule final_price <= price_snapshot is dropped. The doctor's price (price_snapshot) still
-- stays positive and the final price still cannot be negative.
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_price_check;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_price_check
  CHECK (price_snapshot > 0 AND final_price >= 0);
