-- Result flag for each test (card 12.6 follow-up, D-247): high, normal or low. Required before the results can be published.
ALTER TABLE "lab_results" ADD COLUMN "flag" TEXT;
ALTER TABLE public.lab_results ADD CONSTRAINT lab_results_flag_check CHECK (flag IS NULL OR flag IN ('high', 'normal', 'low'));
