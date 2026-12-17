-- Main lab tests (card B, D-302): lab staff mark the tests that staff and marketers see as the main list.
-- Existing tests start off the main list, so nothing changes until lab staff pick tests.
ALTER TABLE "lab_tests" ADD COLUMN "is_main" BOOLEAN NOT NULL DEFAULT false;
