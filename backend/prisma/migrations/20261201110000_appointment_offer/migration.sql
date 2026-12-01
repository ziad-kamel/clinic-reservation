-- The offer applied to a booking (card 6.3, FR-O6, FR-O7, D-192). Set when the booking is made and never changed,
-- so ending or removing the offer later does not alter the booking. Null when no offer was active.
ALTER TABLE "appointments" ADD COLUMN "offer_id" UUID;

-- CreateIndex
CREATE INDEX "appointments_offer_id_idx" ON "appointments"("offer_id");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
