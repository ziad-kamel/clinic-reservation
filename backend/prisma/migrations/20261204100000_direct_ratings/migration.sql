-- Ratings of a doctor without a visit (D-228, ziad's comment of 4 Dec 2026).
-- A rating now names its doctor. A visit rating keeps its appointment and must match that visit's doctor and patient
-- (one per visit, as before). A direct rating has no appointment, and a patient can give one per doctor. Ratings are
-- still never changed or deleted.

ALTER TABLE public.ratings ADD COLUMN doctor_id UUID;

-- Every existing rating is a visit rating, so it takes the doctor of its visit. The immutable trigger would refuse
-- this UPDATE, so it is paused for the backfill only and switched back on straight after.
ALTER TABLE public.ratings DISABLE TRIGGER ratings_immutable_trigger;
UPDATE public.ratings r SET doctor_id = a.doctor_id FROM public.appointments a WHERE a.id = r.appointment_id;
ALTER TABLE public.ratings ENABLE TRIGGER ratings_immutable_trigger;

ALTER TABLE public.ratings ALTER COLUMN doctor_id SET NOT NULL;
ALTER TABLE public.ratings ALTER COLUMN appointment_id DROP NOT NULL;

ALTER TABLE public.ratings ADD CONSTRAINT ratings_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.doctors(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX ratings_doctor_id_idx ON public.ratings (doctor_id);

-- One direct rating per patient and doctor. Visit ratings have an appointment, so they are not affected.
CREATE UNIQUE INDEX ratings_patient_doctor_direct_key ON public.ratings (patient_id, doctor_id) WHERE appointment_id IS NULL;

-- The guard: a direct rating names an active doctor of this clinic, from a patient of this clinic. A visit rating
-- needs a completed visit of this patient, and the doctor must be that visit's doctor (BR-7, FR-P12).
CREATE OR REPLACE FUNCTION public.ratings_guard_insert() RETURNS trigger
    LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.appointment_id IS NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.doctors d
      JOIN public.users u ON u.id = d.user_id
      JOIN public.patients p ON p.id = NEW.patient_id
      WHERE d.id = NEW.doctor_id
        AND d.clinic_id = NEW.clinic_id
        AND p.clinic_id = NEW.clinic_id
        AND u.is_active
    ) THEN
      RAISE EXCEPTION 'only an active doctor of this clinic can be rated' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.appointments a
    WHERE a.id = NEW.appointment_id
      AND a.clinic_id = NEW.clinic_id
      AND a.patient_id = NEW.patient_id
      AND a.doctor_id = NEW.doctor_id
      AND a.status = 'completed'
  ) THEN
    RAISE EXCEPTION 'only a completed visit of this patient can be rated' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Doctor statistics now come straight from the ratings table, since every rating names its doctor.
DROP VIEW public.doctor_rating_stats;
CREATE VIEW public.doctor_rating_stats WITH (security_invoker = true) AS
SELECT
  r.clinic_id,
  r.doctor_id,
  avg(r.stars)::numeric(3, 2) AS avg_stars,
  count(*)::int AS rating_count
FROM public.ratings r
GROUP BY r.clinic_id, r.doctor_id;
