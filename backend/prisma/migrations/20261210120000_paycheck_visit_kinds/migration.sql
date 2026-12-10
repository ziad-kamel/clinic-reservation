-- Doctor paychecks show the visits as appointments and consultations (PR 172, D-263).
-- The counts are saved on the paycheck when it is confirmed. Older paychecks are filled from the visits of their day.

ALTER TABLE "money_entries" ADD COLUMN "appointment_visits" INTEGER;
ALTER TABLE "money_entries" ADD COLUMN "consultation_visits" INTEGER;

-- Paid paychecks are locked by a trigger (money_entries_guard). This one-time fill of older paychecks is the only
-- change allowed to a locked row; the trigger is switched off for this statement and switched back on right after.
ALTER TABLE public.money_entries DISABLE TRIGGER money_entries_guard_trigger;

UPDATE "money_entries" m
SET "appointment_visits" = counts.appointments,
    "consultation_visits" = counts.consultations
FROM (
  SELECT
    e.id,
    COUNT(*) FILTER (WHERE a.kind = 'appointment') AS appointments,
    COUNT(*) FILTER (WHERE a.kind = 'consultation') AS consultations
  FROM "money_entries" e
  JOIN "doctors" d ON d.user_id = e.related_user_id AND d.clinic_id = e.clinic_id
  JOIN "appointments" a ON a.doctor_id = d.id
    AND a.clinic_id = e.clinic_id
    AND a.status = 'completed'
    AND a.doctor_fee IS NOT NULL
    AND (a.starts_at AT TIME ZONE 'Africa/Cairo')::date = e.entry_date
  WHERE e.category = 'doctor_paycheck'
  GROUP BY e.id
) counts
WHERE m.id = counts.id;

ALTER TABLE public.money_entries ENABLE TRIGGER money_entries_guard_trigger;
