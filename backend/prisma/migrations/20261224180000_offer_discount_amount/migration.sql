-- Card 3 follow-up: an offer type can take a percent off or a fixed amount off the doctor visit price.
ALTER TABLE "offer_types" ADD COLUMN IF NOT EXISTS "discount_mode" TEXT NOT NULL DEFAULT 'percent';
ALTER TABLE "offer_types" DROP CONSTRAINT IF EXISTS "offer_types_discount_mode_check";
ALTER TABLE "offer_types" ADD CONSTRAINT "offer_types_discount_mode_check"
  CHECK ("discount_mode" IN ('percent', 'amount'));

ALTER TABLE "offers" ADD COLUMN IF NOT EXISTS "discount_amount" DECIMAL(10, 2);
