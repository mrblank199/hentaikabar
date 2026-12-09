-- =====================================================================
-- Hentai Kabar – Supabase schema (idempotent: safe to run multiple times)
-- Run in Supabase Dashboard -> SQL Editor
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- TABLES ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  coins integer not null default 0 check (coins >= 0),
  is_vip boolean not null default false,
  vip_expires_at timestamptz,
  is_admin boolean not null default false,
  last_checkin_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  poster_url text,
  genre text default '',
  content_type text not null default 'MOVIE' check (content_type in ('MOVIE','SERIES')),
  url_480p text,
  url_1080p text,
  download_url text,
  coin_cost integer not null default 5 check (coin_cost >= 0),
  views integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.movies add column if not exists views integer not null default 0;

create table if not exists public.episodes (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.movies(id) on delete cascade,
  episode_number integer not null,
  title text default '',
  url_480p text,
  url_1080p text,
  download_url text,
  coin_cost integer not null default 5 check (coin_cost >= 0),
  created_at timestamptz not null default now(),
  unique (series_id, episode_number)
);

create table if not exists public.topup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('VIP','COIN')),
  package_label text not null,
  coins integer not null default 0 check (coins >= 0),
  vip_days integer not null default 0 check (vip_days >= 0),
  price text,
  receipt_path text not null,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  created_at timestamptz not null default now()
);

create table if not exists public.unlocked_downloads (
  user_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null,
  is_episode boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create table if not exists public.watchlist (
  user_id uuid not null references public.profiles(id) on delete cascade,
  movie_id uuid not null references public.movies(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, movie_id)
);

create table if not exists public.movie_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  note text default '',
  status text not null default 'PENDING' check (status in ('PENDING','COMPLETED','REJECTED')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value text not null default ''
);
insert into public.site_settings(key, value) values
  ('marquee_text',''),('popup_ad_url',''),('banner_ad_title',''),('banner_ad_image',''),('banner_ad_url',''),('checkin_coins','1'),('telegram_contact',''),('kpay_info',''),('wave_info','')
on conflict (key) do nothing;

create index if not exists idx_movies_created on public.movies(created_at desc);
create index if not exists idx_episodes_series on public.episodes(series_id, episode_number);
create index if not exists idx_topup_status on public.topup_requests(status, created_at);

-- ---------- HELPERS ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_service() returns boolean
language sql stable set search_path = public as $
  select coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres','service_role','supabase_admin');
$$;

-- ---------- NEW USER TRIGGER ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email) values (new.id, lower(new.email))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- LIMIT 3 PENDING MOVIE REQUESTS ----------
create or replace function public.limit_pending_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.movie_requests where user_id = new.user_id and status = 'PENDING') >= 3 then
    raise exception 'REQUEST_LIMIT: max 3 pending requests';
  end if;
  return new;
end $$;
drop trigger if exists trg_limit_pending_requests on public.movie_requests;
create trigger trg_limit_pending_requests before insert on public.movie_requests
  for each row execute function public.limit_pending_requests();

-- ---------- SAFE PUBLIC VIEWS (hide url_1080p & download_url) ----------
create or replace view public.public_movies as
  select id, title, description, poster_url, genre, content_type, url_480p,
         coalesce(url_1080p,'') <> '' as has_1080p,
         coalesce(download_url,'') <> '' as has_download,
         coin_cost, views, created_at
  from public.movies;

create or replace view public.public_episodes as
  select id, series_id, episode_number, title, url_480p,
         coalesce(url_1080p,'') <> '' as has_1080p,
         coalesce(download_url,'') <> '' as has_download,
         coin_cost, created_at
  from public.episodes;

-- ---------- ROW LEVEL SECURITY ----------
alter table public.profiles enable row level security;
alter table public.movies enable row level security;
alter table public.episodes enable row level security;
alter table public.topup_requests enable row level security;
alter table public.unlocked_downloads enable row level security;
alter table public.watchlist enable row level security;
alter table public.movie_requests enable row level security;
alter table public.site_settings enable row level security;

-- Remove legacy policies before defining the intended least-privilege set.
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists profiles_select on public.profiles;
drop policy if exists "Public read access" on public.movies;
drop policy if exists movies_admin_all on public.movies;
drop policy if exists "Public read access" on public.episodes;
drop policy if exists episodes_admin_all on public.episodes;
drop policy if exists "Users insert own requests" on public.topup_requests;
drop policy if exists "Users view own requests" on public.topup_requests;
drop policy if exists topup_select on public.topup_requests;
drop policy if exists topup_insert on public.topup_requests;
drop policy if exists "Users manage own unlocks" on public.unlocked_downloads;
drop policy if exists unlocked_select on public.unlocked_downloads;
drop policy if exists "Users manage own watchlist" on public.watchlist;
drop policy if exists watchlist_select on public.watchlist;
drop policy if exists watchlist_insert on public.watchlist;
drop policy if exists watchlist_delete on public.watchlist;
drop policy if exists "Users insert own requests" on public.movie_requests;
drop policy if exists "Users view own requests" on public.movie_requests;
drop policy if exists mreq_select on public.movie_requests;
drop policy if exists mreq_insert on public.movie_requests;
drop policy if exists mreq_admin_update on public.movie_requests;
drop policy if exists "Public read access" on public.site_settings;
drop policy if exists "Public read site_settings" on public.site_settings;
drop policy if exists settings_select on public.site_settings;
drop policy if exists settings_admin_write on public.site_settings;

-- Profiles: users may read only their own row; admins may read all rows.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

-- Base content tables are admin-only. Public browsing uses the safe views below.
create policy movies_admin_all on public.movies for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy episodes_admin_all on public.episodes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Top-up requests: owner can submit/read; admins can read and decide via RPC.
create policy topup_select on public.topup_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy topup_insert on public.topup_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'PENDING');

-- Unlock history is read-only to the owner; changes happen through guarded RPCs.
create policy unlocked_select on public.unlocked_downloads for select to authenticated
  using (user_id = (select auth.uid()));

-- Watchlist: each user manages only their own entries.
create policy watchlist_select on public.watchlist for select to authenticated
  using (user_id = (select auth.uid()));
create policy watchlist_insert on public.watchlist for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy watchlist_delete on public.watchlist for delete to authenticated
  using (user_id = (select auth.uid()));

-- Movie requests: owner submits/views; admins update status.
create policy mreq_select on public.movie_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy mreq_insert on public.movie_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'PENDING');
create policy mreq_admin_update on public.movie_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Site settings are public-readable; only admins can modify them.
create policy settings_select on public.site_settings for select to anon, authenticated using (true);
create policy settings_admin_write on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- TABLE PRIVILEGES (defence in depth) ----------
revoke all on table public.profiles, public.movies, public.episodes, public.topup_requests,
  public.unlocked_downloads, public.watchlist, public.movie_requests, public.site_settings
  from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.movies, public.episodes to authenticated;
grant select, insert on public.topup_requests to authenticated;
grant select on public.unlocked_downloads to authenticated;
grant select, insert, delete on public.watchlist to authenticated;
grant select, insert, update on public.movie_requests to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;
revoke all on public.public_movies, public.public_episodes from public, anon, authenticated;
grant select on public.public_movies, public.public_episodes to anon, authenticated;

-- ---------- RPC FUNCTIONS (SECURITY DEFINER, row locking) ----------

-- Active VIP check on the server
create or replace function public._is_active_vip(p public.profiles) returns boolean
language sql stable as $function$
  select p.is_vip = true and p.vip_expires_at is not null and p.vip_expires_at > now();
$function$;

-- Expired VIP memberships are persisted as Free daily by pg_cron.
create or replace function public.expire_expired_vips() returns integer
language plpgsql security definer set search_path = public as $function$
declare affected integer;
begin
  update public.profiles
     set is_vip = false
   where is_vip = true
     and vip_expires_at is not null
     and vip_expires_at <= now();
  get diagnostics affected = row_count;
  return affected;
end
$function$;

revoke all on function public.expire_expired_vips() from public, anon, authenticated;
grant execute on function public.expire_expired_vips() to service_role;

-- Requires Supabase's pg_cron extension (available in Supabase projects).
create extension if not exists pg_cron;
do $block$
begin
  if exists (select 1 from cron.job where jobname = 'expire-vip-memberships-daily') then
    perform cron.unschedule(jobid)
      from cron.job where jobname = 'expire-vip-memberships-daily';
  end if;
  perform cron.schedule(
    'expire-vip-memberships-daily',
    '5 0 * * *',
    'select public.expire_expired_vips();'
  );
end
$block$;

create or replace function public.get_1080p_stream(p_target_id uuid, p_is_episode boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare prof public.profiles; v text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into prof from public.profiles where id = auth.uid() for update;
  if not found or not public._is_active_vip(prof) then raise exception 'VIP_REQUIRED'; end if;
  if p_is_episode then select url_1080p into v from public.episodes where id = p_target_id;
  else select url_1080p into v from public.movies where id = p_target_id; end if;
  if v is null or v = '' then raise exception 'NO_1080P_AVAILABLE'; end if;
  return v;
end $$;

create or replace function public.daily_checkin() returns integer
language plpgsql security definer set search_path = public as $
declare
  prof public.profiles;
  today date := (now() at time zone 'Asia/Yangon')::date;
  reward integer := 1;
  configured text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into prof from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  if prof.last_checkin_date = today then raise exception 'ALREADY_CHECKED_IN'; end if;
  select value into configured from public.site_settings where key = 'checkin_coins';
  if configured is not null and configured ~ '^\\d+

create or replace function public.unlock_download(p_target_id uuid, p_is_episode boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare prof public.profiles; v text; cost int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into prof from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  if not public._is_active_vip(prof) then raise exception 'VIP_REQUIRED'; end if;
  if p_is_episode then select download_url, coin_cost into v, cost from public.episodes where id = p_target_id;
  else select download_url, coin_cost into v, cost from public.movies where id = p_target_id; end if;
  if v is null or v = '' then raise exception 'NO_DOWNLOAD_AVAILABLE'; end if;
  if exists (select 1 from public.unlocked_downloads where user_id = prof.id and target_id = p_target_id) then
    return v; -- already unlocked: no second charge
  end if;
  if prof.coins < cost then raise exception 'INSUFFICIENT_COINS'; end if;
  update public.profiles set coins = coins - cost where id = prof.id;
  insert into public.unlocked_downloads(user_id, target_id, is_episode) values (prof.id, p_target_id, p_is_episode);
  return v;
end $$;

create or replace function public.approve_topup(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.topup_requests; prof public.profiles; base timestamptz;
begin
  if not (public.is_admin() or public.is_service()) then raise exception 'FORBIDDEN'; end if;
  select * into r from public.topup_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if r.status <> 'PENDING' then raise exception 'ALREADY_PROCESSED'; end if;
  select * into prof from public.profiles where id = r.user_id for update;
  if r.coins > 0 then update public.profiles set coins = coins + r.coins where id = prof.id; end if;
  if r.vip_days > 0 then
    base := case when prof.is_vip and prof.vip_expires_at > now() then prof.vip_expires_at else now() end;
    update public.profiles set is_vip = true, vip_expires_at = base + make_interval(days => r.vip_days) where id = prof.id;
  end if;
  update public.topup_requests set status = 'APPROVED' where id = r.id;
  return jsonb_build_object('ok', true, 'user_id', r.user_id);
end $$;

create or replace function public.reject_topup(p_request_id uuid) returns void
language plpgsql security definer set search_path = public as $
declare r public.topup_requests;
begin
  if not (public.is_admin() or public.is_service()) then raise exception 'FORBIDDEN'; end if;
  select * into r from public.topup_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if r.status <> 'PENDING' then raise exception 'ALREADY_PROCESSED'; end if;
  update public.topup_requests set status = 'REJECTED' where id = r.id;
end $;

create or replace function public.increment_view_count(p_movie_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.movies set views = views + 1 where id = p_movie_id;
$$;

-- Admin-bot only helpers (service_role)
create or replace function public.admin_adjust_coins(p_email text, p_amount integer) returns integer
language plpgsql security definer set search_path = public as $$
declare prof public.profiles; newc int;
begin
  if not public.is_service() then raise exception 'FORBIDDEN'; end if;
  select * into prof from public.profiles where lower(email) = lower(p_email) for update;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  newc := greatest(prof.coins + p_amount, 0);
  update public.profiles set coins = newc where id = prof.id;
  return newc;
end $$;

create or replace function public.admin_add_vip_days(p_email text, p_days integer) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare prof public.profiles; base timestamptz; res timestamptz;
begin
  if not public.is_service() then raise exception 'FORBIDDEN'; end if;
  select * into prof from public.profiles where lower(email) = lower(p_email) for update;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  base := case when prof.is_vip and prof.vip_expires_at > now() then prof.vip_expires_at else now() end;
  res := base + make_interval(days => p_days);
  update public.profiles set is_vip = true, vip_expires_at = res where id = prof.id;
  return res;
end $$;

-- Validate top-up package identity and receipt ownership server-side.
create or replace function public.validate_topup_request()
returns trigger language plpgsql security definer set search_path = public as $
declare
  expected_coins integer := 0;
  expected_days integer := 0;
  expected_price text;
  expected_label text;
  price_key text;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then raise exception 'INVALID_TOPUP_OWNER'; end if;
  if new.kind = 'VIP' then
    if new.package_label = '7 Days VIP' then expected_days := 7; price_key := 'vip7_price'; expected_label := '7 Days VIP';
    elsif new.package_label = '30 Days VIP' then expected_days := 30; price_key := 'vip30_price'; expected_label := '30 Days VIP';
    else raise exception 'INVALID_VIP_PACKAGE'; end if;
  elsif new.kind = 'COIN' then
    if new.package_label = '20 Coins' then expected_coins := 20; price_key := 'coin20_price'; expected_label := '20 Coins';
    elsif new.package_label = '50 Coins' then expected_coins := 50; price_key := 'coin50_price'; expected_label := '50 Coins';
    elsif new.package_label = '100 Coins' then expected_coins := 100; price_key := 'coin100_price'; expected_label := '100 Coins';
    else raise exception 'INVALID_COIN_PACKAGE'; end if;
  else raise exception 'INVALID_TOPUP_KIND'; end if;

  select nullif(value, '') into expected_price from public.site_settings where key = price_key;
  if expected_price is null then
    if new.kind = 'VIP' and expected_days = 7 then expected_price := '3,000 Ks';
    elsif new.kind = 'VIP' then expected_price := '10,000 Ks';
    elsif expected_coins = 20 then expected_price := '2,000 Ks';
    elsif expected_coins = 50 then expected_price := '4,500 Ks';
    else expected_price := '8,000 Ks'; end if;
  end if;

  if new.package_label <> expected_label or coalesce(new.coins,0) <> expected_coins
     or coalesce(new.vip_days,0) <> expected_days or coalesce(new.price,'') <> expected_price
     or new.status <> 'PENDING' then raise exception 'TOPUP_PACKAGE_MISMATCH'; end if;
  if new.receipt_path is null or split_part(new.receipt_path,'/',1) <> auth.uid()::text
     or position('/' in new.receipt_path) = 0 then raise exception 'INVALID_RECEIPT_PATH'; end if;
  return new;
end $;
drop trigger if exists validate_topup_request_before_insert on public.topup_requests;
create trigger validate_topup_request_before_insert before insert on public.topup_requests
for each row execute function public.validate_topup_request();
revoke all on function public.validate_topup_request() from public, anon, authenticated;

-- Function execute privileges
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_1080p_stream(uuid, boolean) to authenticated;
grant execute on function public.daily_checkin() to authenticated;
grant execute on function public.unlock_download(uuid, boolean) to authenticated;
grant execute on function public.approve_topup(uuid) to authenticated;
grant execute on function public.reject_topup(uuid) to authenticated;
grant execute on function public.increment_view_count(uuid) to anon, authenticated;

-- ---------- STORAGE ----------
insert into storage.buckets (id, name, public) values ('posters','posters', true)
  on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public) values ('receipts','receipts', false)
  on conflict (id) do update set public = false;

drop policy if exists posters_public_read on storage.objects;
create policy posters_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'posters');
drop policy if exists posters_admin_insert on storage.objects;
create policy posters_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'posters' and public.is_admin());
drop policy if exists posters_admin_update on storage.objects;
create policy posters_admin_update on storage.objects for update to authenticated using (bucket_id = 'posters' and public.is_admin());
drop policy if exists posters_admin_delete on storage.objects;
create policy posters_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'posters' and public.is_admin());

drop policy if exists receipts_user_insert on storage.objects;
create policy receipts_user_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

grant execute on all functions in schema public to service_role;
 then
    reward := greatest(1, least(configured::integer, 1000));
  end if;
  update public.profiles set coins = coins + reward, last_checkin_date = today where id = prof.id;
  return reward;
end $;

create or replace function public.unlock_download(p_target_id uuid, p_is_episode boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare prof public.profiles; v text; cost int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into prof from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  if not public._is_active_vip(prof) then raise exception 'VIP_REQUIRED'; end if;
  if p_is_episode then select download_url, coin_cost into v, cost from public.episodes where id = p_target_id;
  else select download_url, coin_cost into v, cost from public.movies where id = p_target_id; end if;
  if v is null or v = '' then raise exception 'NO_DOWNLOAD_AVAILABLE'; end if;
  if exists (select 1 from public.unlocked_downloads where user_id = prof.id and target_id = p_target_id) then
    return v; -- already unlocked: no second charge
  end if;
  if prof.coins < cost then raise exception 'INSUFFICIENT_COINS'; end if;
  update public.profiles set coins = coins - cost where id = prof.id;
  insert into public.unlocked_downloads(user_id, target_id, is_episode) values (prof.id, p_target_id, p_is_episode);
  return v;
end $$;

create or replace function public.approve_topup(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.topup_requests; prof public.profiles; base timestamptz;
begin
  if not (public.is_admin() or public.is_service()) then raise exception 'FORBIDDEN'; end if;
  select * into r from public.topup_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if r.status <> 'PENDING' then raise exception 'ALREADY_PROCESSED'; end if;
  select * into prof from public.profiles where id = r.user_id for update;
  if r.coins > 0 then update public.profiles set coins = coins + r.coins where id = prof.id; end if;
  if r.vip_days > 0 then
    base := case when prof.is_vip and prof.vip_expires_at > now() then prof.vip_expires_at else now() end;
    update public.profiles set is_vip = true, vip_expires_at = base + make_interval(days => r.vip_days) where id = prof.id;
  end if;
  update public.topup_requests set status = 'APPROVED' where id = r.id;
  return jsonb_build_object('ok', true, 'user_id', r.user_id);
end $$;

create or replace function public.reject_topup(p_request_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.is_service()) then raise exception 'FORBIDDEN'; end if;
  update public.topup_requests set status = 'REJECTED' where id = p_request_id and status = 'PENDING';
end $$;

create or replace function public.increment_view_count(p_movie_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.movies set views = views + 1 where id = p_movie_id;
$$;

-- Admin-bot only helpers (service_role)
create or replace function public.admin_adjust_coins(p_email text, p_amount integer) returns integer
language plpgsql security definer set search_path = public as $$
declare prof public.profiles; newc int;
begin
  if not public.is_service() then raise exception 'FORBIDDEN'; end if;
  select * into prof from public.profiles where lower(email) = lower(p_email) for update;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  newc := greatest(prof.coins + p_amount, 0);
  update public.profiles set coins = newc where id = prof.id;
  return newc;
end $$;

create or replace function public.admin_add_vip_days(p_email text, p_days integer) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare prof public.profiles; base timestamptz; res timestamptz;
begin
  if not public.is_service() then raise exception 'FORBIDDEN'; end if;
  select * into prof from public.profiles where lower(email) = lower(p_email) for update;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  base := case when prof.is_vip and prof.vip_expires_at > now() then prof.vip_expires_at else now() end;
  res := base + make_interval(days => p_days);
  update public.profiles set is_vip = true, vip_expires_at = res where id = prof.id;
  return res;
end $$;

-- Function execute privileges
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_1080p_stream(uuid, boolean) to authenticated;
grant execute on function public.daily_checkin() to authenticated;
grant execute on function public.unlock_download(uuid, boolean) to authenticated;
grant execute on function public.approve_topup(uuid) to authenticated;
grant execute on function public.reject_topup(uuid) to authenticated;
grant execute on function public.increment_view_count(uuid) to anon, authenticated;

-- ---------- STORAGE ----------
insert into storage.buckets (id, name, public) values ('posters','posters', true)
  on conflict (id) do update set public = true;
insert into storage.buckets (id, name, public) values ('receipts','receipts', false)
  on conflict (id) do update set public = false;

drop policy if exists posters_public_read on storage.objects;
create policy posters_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'posters');
drop policy if exists posters_admin_insert on storage.objects;
create policy posters_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'posters' and public.is_admin());
drop policy if exists posters_admin_update on storage.objects;
create policy posters_admin_update on storage.objects for update to authenticated using (bucket_id = 'posters' and public.is_admin());
drop policy if exists posters_admin_delete on storage.objects;
create policy posters_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'posters' and public.is_admin());

drop policy if exists receipts_user_insert on storage.objects;
create policy receipts_user_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

grant execute on all functions in schema public to service_role;
