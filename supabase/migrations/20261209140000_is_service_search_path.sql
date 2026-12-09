-- Pin the helper function search_path to prevent schema-shadowing attacks.
alter function public.is_service() set search_path = public;
