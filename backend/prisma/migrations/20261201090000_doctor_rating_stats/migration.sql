-- Doctor rating statistics (card 5.2, FR-P10, BR-8, D-184). Average stars and rating count per doctor, from the ratings
-- table. security_invoker makes the view follow the caller's row-level security, like every other table (D-99).
CREATE VIEW public.doctor_rating_stats WITH (security_invoker = true) AS
SELECT
  a.clinic_id,
  a.doctor_id,
  avg(r.stars)::numeric(3, 2) AS avg_stars,
  count(*)::int AS rating_count
FROM public.ratings r
JOIN public.appointments a ON a.id = r.appointment_id
GROUP BY a.clinic_id, a.doctor_id;
