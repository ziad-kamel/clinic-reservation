-- Lab test management (card 12.8): the unit of each test and its normal range for a male and for a female patient.
-- All three are optional. Text values are trimmed and kept short.
ALTER TABLE "lab_tests" ADD COLUMN "unit" TEXT;
ALTER TABLE "lab_tests" ADD COLUMN "normal_range_male" TEXT;
ALTER TABLE "lab_tests" ADD COLUMN "normal_range_female" TEXT;
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_unit_check CHECK (unit IS NULL OR char_length(btrim(unit)) BETWEEN 1 AND 30);
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_normal_range_male_check CHECK (normal_range_male IS NULL OR char_length(btrim(normal_range_male)) BETWEEN 1 AND 100);
ALTER TABLE public.lab_tests ADD CONSTRAINT lab_tests_normal_range_female_check CHECK (normal_range_female IS NULL OR char_length(btrim(normal_range_female)) BETWEEN 1 AND 100);
