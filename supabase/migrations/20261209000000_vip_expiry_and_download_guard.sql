-- VIP expiry persistence and server-side VIP authorization.
-- Safe for existing users: preserves profiles, coin balances, expiry timestamps,
-- and existing unlocked_downloads rows.

create or replace function public._is_active_vip(p public.profiles)
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce(p.is_vip, false)
     and p.vip_expires_at is not null
     and p.vip_expires_at > now();
$$;

-- 1080p stream URLs are only returned to authenticated users with active VIP.
create or replace function public.get_1080p_stream(
  p_target_id uuid,
  p_is_episode boolean default false
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prof public.profiles;
  v text;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into prof
    from public.profiles
   where id = auth.uid()
   for update;

  if not found or not public._is_active_vip(prof) then
    raise exception 'VIP_REQUIRED';
  end if;

  if p_is_episode then
    select url_1080p into v from public.episodes where id = p_target_id;
  else
    select url_1080p into v from public.movies where id = p_target_id;
  end if;

  if v is null or v = '' then
    raise exception 'NO_1080P_AVAILABLE';
  end if;

  return v;
end;
$$;

-- VIP download authorization is enforced in the database, not just the UI.
-- VIP downloads remain free, matching the existing website behavior.
create or replace function public.unlock_download(
  p_target_id uuid,
  p_is_episode boolean default false
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  prof public.profiles;
  v text;
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into prof
    from public.profiles
   where id = auth.uid()
   for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if not public._is_active_vip(prof) then
    raise exception 'VIP_REQUIRED';
  end if;

  if p_is_episode then
    select download_url into v
      from public.episodes
     where id = p_target_id;
  else
    select download_url into v
      from public.movies
     where id = p_target_id;
  end if;

  if v is null or v = '' then
    raise exception 'NO_DOWNLOAD_AVAILABLE';
  end if;

  return v;
end;
$$;

-- These RPCs are available only to signed-in users.
revoke all on function public.get_1080p_stream(uuid, boolean) from public, anon;
grant execute on function public.get_1080p_stream(uuid, boolean) to authenticated;
revoke all on function public.unlock_download(uuid, boolean) from public, anon;
grant execute on function public.unlock_download(uuid, boolean) to authenticated;
revoke all on function public._is_active_vip(public.profiles) from public, anon, authenticated;

-- Scheduled cleanup only changes the VIP flag; expiry timestamps and balances stay intact.
create or replace function public.expire_expired_vips()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  affected integer;
begin
  update public.profiles
     set is_vip = false
   where is_vip is true
     and vip_expires_at is not null
     and vip_expires_at <= now();

  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke all on function public.expire_expired_vips() from public, anon, authenticated;
grant execute on function public.expire_expired_vips() to service_role;

-- Supabase's supported pg_cron installation schema.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

do $$
begin
  if exists (
    select 1 from cron.job
     where jobname = 'expire-vip-memberships-daily'
  ) then
    perform cron.unschedule(jobid)
      from cron.job
     where jobname = 'expire-vip-memberships-daily';
  end if;

  -- 00:05 UTC every day (06:35 Myanmar time).
  perform cron.schedule(
    'expire-vip-memberships-daily',
    '5 0 * * *',
    'select public.expire_expired_vips();'
  );
end;
$$;
