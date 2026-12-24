-- Card 3: a general offer (an offer type with no specialization) has target_type 'general'. The check from
-- 20261204110000 did not allow it, so the offer insert failed. Replace the check with one that also allows general.
-- Guarded, so running it twice is safe.
ALTER TABLE "offers" DROP CONSTRAINT IF EXISTS "offers_target_type_check";
ALTER TABLE "offers" ADD CONSTRAINT "offers_target_type_check" CHECK ("target_type" IN ('appointment', 'general', 'lab_test', 'medicine'));
