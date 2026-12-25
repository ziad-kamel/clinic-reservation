-- A lab offer is either a percent off each test or a typed price per test (D-347, ziad 25 Dec). The typed prices
-- are a bundle: the offer covers only the tests listed with a price. Existing lab offers stay percent offers.
ALTER TABLE public.offers ADD COLUMN lab_pricing TEXT NOT NULL DEFAULT 'percent';
ALTER TABLE public.offers ADD CONSTRAINT offers_lab_pricing_check CHECK (lab_pricing IN ('percent', 'price'));

ALTER TABLE public.offer_lab_tests ADD COLUMN price NUMERIC(10, 2);
ALTER TABLE public.offer_lab_tests ADD CONSTRAINT offer_lab_tests_price_check CHECK (price IS NULL OR price >= 0);
