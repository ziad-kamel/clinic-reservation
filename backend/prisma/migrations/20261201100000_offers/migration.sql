-- CreateTable
CREATE TABLE "offers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "title_ar" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "description_ar" TEXT NOT NULL,
    "description_en" TEXT NOT NULL,
    "image_path" TEXT NOT NULL,
    "discount_percent" DECIMAL(5,2) NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "removed_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "offers_clinic_id_starts_at_idx" ON "offers"("clinic_id", "starts_at");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_clinic_id_fkey" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Discount is 1 to 90 percent and the window must end after it starts (FR-O1, D-186).
ALTER TABLE public.offers ADD CONSTRAINT offers_discount_check CHECK (discount_percent BETWEEN 1 AND 90);
ALTER TABLE public.offers ADD CONSTRAINT offers_window_check CHECK (ends_at > starts_at);

-- Row-level security on, as on every public table (D-99). The backend enforces the marketer rules.
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
