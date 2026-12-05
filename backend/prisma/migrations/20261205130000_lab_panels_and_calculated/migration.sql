-- Test panels and calculated tests (card 12.10). A test is single, a panel (holds other tests), or calculated
-- (its value is worked out from other tests by one fixed formula). Booked items keep the kind and formula they had.
ALTER TABLE "lab_tests" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'single';
ALTER TABLE "lab_tests" ADD COLUMN "formula" TEXT;
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_kind_check CHECK (kind IN ('single', 'panel', 'calculated'));
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_formula_check CHECK (formula IS NULL OR formula IN ('sum', 'difference', 'ratio', 'average', 'anion_gap', 'ldl'));

ALTER TABLE "lab_booking_items" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'single';
ALTER TABLE "lab_booking_items" ADD COLUMN "formula" TEXT;
ALTER TABLE public.lab_booking_items ADD CONSTRAINT lab_booking_items_kind_check CHECK (kind IN ('single', 'panel', 'calculated'));

CREATE TABLE "lab_panel_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "panel_id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_panel_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "lab_panel_items_panel_id_test_id_key" ON "lab_panel_items"("panel_id", "test_id");
ALTER TABLE "lab_panel_items" ADD CONSTRAINT "lab_panel_items_panel_id_fkey" FOREIGN KEY ("panel_id") REFERENCES "lab_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_panel_items" ADD CONSTRAINT "lab_panel_items_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "lab_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public.lab_panel_items ADD CONSTRAINT lab_panel_items_not_self_check CHECK (panel_id <> test_id);

CREATE TABLE "lab_formula_inputs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "clinic_id" UUID NOT NULL,
    "calculated_test_id" UUID NOT NULL,
    "source_test_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_formula_inputs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "lab_formula_inputs_calculated_test_id_source_test_id_key" ON "lab_formula_inputs"("calculated_test_id", "source_test_id");
CREATE UNIQUE INDEX "lab_formula_inputs_calculated_test_id_position_key" ON "lab_formula_inputs"("calculated_test_id", "position");
ALTER TABLE "lab_formula_inputs" ADD CONSTRAINT "lab_formula_inputs_calculated_test_id_fkey" FOREIGN KEY ("calculated_test_id") REFERENCES "lab_tests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lab_formula_inputs" ADD CONSTRAINT "lab_formula_inputs_source_test_id_fkey" FOREIGN KEY ("source_test_id") REFERENCES "lab_tests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public.lab_formula_inputs ADD CONSTRAINT lab_formula_inputs_position_check CHECK (position >= 0);

ALTER TABLE public.lab_panel_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_formula_inputs ENABLE ROW LEVEL SECURITY;
