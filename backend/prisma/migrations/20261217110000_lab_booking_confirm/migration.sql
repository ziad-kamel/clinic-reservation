-- Card F (D-313): lab bookings can be confirmed by the front desk. Online (patient) bookings start unconfirmed.
-- Bookings that already exist count as confirmed, so the new column does not flag old bookings.
ALTER TABLE "lab_bookings" ADD COLUMN "confirmed_at" TIMESTAMPTZ(3),
ADD COLUMN "confirmed_by_user_id" UUID;

UPDATE "lab_bookings" SET "confirmed_at" = "created_at" WHERE "confirmed_at" IS NULL;
