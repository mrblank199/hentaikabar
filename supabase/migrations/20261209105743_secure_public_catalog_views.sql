-- Keep public catalog endpoints safe while respecting RLS on the underlying content tables.
-- The private helper functions return only catalog-safe columns and omit premium URLs.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.public_movies_data()
returns table (
  id uuid,
  title text,
  description text,
  poster_url text,
  genre text,
  content_type text,
  url_480p text,
  has_1080p boolean,
  has_download boolean,
  coin_cost integer,
  views integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    m.id,
    m.title,
    m.description,
    m.poster_url,
    m.genre,
    m.content_type,
    m.url_480p,
    coalesce(m.url_1080p, '') <> '',
    coalesce(m.download_url, '') <> '',
    m.coin_cost,
    m.views,
    m.created_at
  from public.movies as m
  order by m.created_at desc;
$function$;

create or replace function private.public_episodes_data()
returns table (
  id uuid,
  series_id uuid,
  episode_number integer,
  title text,
  url_480p text,
  has_1080p boolean,
  has_download boolean,
  coin_cost integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    e.id,
    e.series_id,
    e.episode_number,
    e.title,
    e.url_480p,
    coalesce(e.url_1080p, '') <> '',
    coalesce(e.download_url, '') <> '',
    e.coin_cost,
    e.created_at
  from public.episodes as e;
$function$;

revoke all on function private.public_movies_data() from public;
revoke all on function private.public_episodes_data() from public;
grant execute on function private.public_movies_data() to anon, authenticated;
grant execute on function private.public_episodes_data() to anon, authenticated;

create or replace view public.public_movies as
select * from private.public_movies_data();

alter view public.public_movies set (security_invoker = true);

create or replace view public.public_episodes as
select * from private.public_episodes_data();

alter view public.public_episodes set (security_invoker = true);

grant select on public.public_movies to anon, authenticated;
grant select on public.public_episodes to anon, authenticated;
