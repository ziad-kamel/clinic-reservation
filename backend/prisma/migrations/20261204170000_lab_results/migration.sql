-- Lab result entry and publishing (card 12.6, D-245). The lab enters one value per test, each saved on its own.
-- Publishing sets published_at on the booking, and a published booking's results are locked. Results need a paid booking (D-243).

CREATE TABLE "lab_results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "lab_booking_item_id" UUID NOT NULL,
    "value" TEXT NOT NULL,
    "entered_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lab_results_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lab_results_lab_booking_item_id_key" ON "lab_results"("lab_booking_item_id");
CREATE INDEX "lab_results_clinic_id_idx" ON "lab_results"("clinic_id");

ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_lab_booking_item_id_fkey" FOREIGN KEY ("lab_booking_item_id") REFERENCES "lab_booking_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A value is never empty, and it is kept short.
ALTER TABLE public.lab_results ADD CONSTRAINT lab_results_value_check CHECK (char_length(btrim(value)) BETWEEN 1 AND 500);

ALTER TABLE "lab_bookings" ADD COLUMN "published_at" TIMESTAMPTZ(3);
ALTER TABLE "lab_bookings" ADD COLUMN "published_by_user_id" UUID;

-- Published together or not at all.
ALTER TABLE public.lab_bookings ADD CONSTRAINT lab_bookings_published_check CHECK ((published_at IS NULL) = (published_by_user_id IS NULL));

-- Row-level security on, as on every public table (D-99).
ALTER TABLE public.lab_results ENABLE ROW LEVEL SECURITY;
