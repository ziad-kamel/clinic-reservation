-- A free consultation (D-378, ziad 30 Dec): a doctor can set the consultation price to 0, so the saved price of a
-- consultation may be 0. A visit (kind 'appointment') keeps a price above 0. The final price is never negative.
ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_price_check;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_price_check
  CHECK (
    ((kind = 'consultation' AND price_snapshot >= 0) OR (kind = 'appointment' AND price_snapshot > 0))
    AND final_price >= 0
  );
