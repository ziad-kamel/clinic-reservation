-- Security advisor (function_search_path_mutable): pin the search_path of the
-- medical_history trigger function so it cannot be redirected by a caller's search_path.
-- A new migration, because the card 2.2 migration has already run on the dev project.
ALTER FUNCTION public.medical_history_reject_change() SET search_path = '';
