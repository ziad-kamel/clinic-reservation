-- When a visit was completed (card 14.7 follow-up, D-266). A visit completed after its day's paycheck was paid
-- rolls into the next clinic day's paycheck, so the paycheck needs the completion time, not only the day.
ALTER TABLE public.appointments ADD COLUMN completed_at TIMESTAMPTZ(3);

-- Visits completed before this migration: their last update is the nearest time we have.
UPDATE public.appointments SET completed_at = updated_at WHERE status = 'completed' AND completed_at IS NULL;

-- Same trigger as card 14.1 (D-257), plus the completion time, set once when the visit is completed.
CREATE OR REPLACE FUNCTION public.appointments_set_doctor_fee() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.doctor_fee IS NOT NULL AND NEW.doctor_fee IS DISTINCT FROM OLD.doctor_fee THEN
    RAISE EXCEPTION 'the doctor fee of a visit cannot be changed' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.status = 'completed' AND NEW.doctor_fee IS NULL THEN
    NEW.doctor_fee := NEW.price_snapshot;
  END IF;
  IF NEW.status = 'completed' AND NEW.completed_at IS NULL THEN
    NEW.completed_at := now();
  END IF;
  RETURN NEW;
END;
$$;
