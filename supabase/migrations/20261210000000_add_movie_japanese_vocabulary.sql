create table if not exists public.movie_vocabulary (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  japanese text not null,
  reading text not null default '',
  romaji text not null default '',
  meaning_my text not null,
  example text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists movie_vocabulary_movie_order_idx on public.movie_vocabulary (movie_id, sort_order, created_at);
alter table public.movie_vocabulary enable row level security;
drop policy if exists movie_vocabulary_public_read on public.movie_vocabulary;
create policy movie_vocabulary_public_read on public.movie_vocabulary for select to anon, authenticated using (true);
drop policy if exists movie_vocabulary_admin_insert on public.movie_vocabulary;
create policy movie_vocabulary_admin_insert on public.movie_vocabulary for insert to authenticated with check (public.is_admin());
drop policy if exists movie_vocabulary_admin_update on public.movie_vocabulary;
create policy movie_vocabulary_admin_update on public.movie_vocabulary for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists movie_vocabulary_admin_delete on public.movie_vocabulary;
create policy movie_vocabulary_admin_delete on public.movie_vocabulary for delete to authenticated using (public.is_admin());
revoke all on table public.movie_vocabulary from public, anon, authenticated;
grant select on table public.movie_vocabulary to anon, authenticated;
grant insert, update, delete on table public.movie_vocabulary to authenticated;
grant all on table public.movie_vocabulary to service_role;
