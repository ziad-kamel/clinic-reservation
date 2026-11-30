-- Security advisor (function_search_path_mutable): pin the search_path of the
-- audit_log trigger function so it cannot be redirected by a caller's search_path.
-- A new migration, because the original one has already run on the dev project.
ALTER FUNCTION public.audit_log_reject_change() SET search_path = '';
