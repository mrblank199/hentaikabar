-- Public catalog is intentionally exposed through this limited-column view.
-- Keep it owner-privileged so anonymous visitors can read the catalog without
-- granting them direct access to the underlying movies table or VIP URLs.
CREATE OR REPLACE VIEW public.public_movies
WITH (security_invoker = false)
AS
SELECT
  id,
  title,
  description,
  poster_url,
  genre,
  content_type,
  url_480p,
  COALESCE(url_1080p, ''::text) <> ''::text AS has_1080p,
  COALESCE(download_url, ''::text) <> ''::text AS has_download,
  coin_cost,
  views,
  created_at
FROM public.movies;

GRANT SELECT ON public.public_movies TO anon, authenticated;
