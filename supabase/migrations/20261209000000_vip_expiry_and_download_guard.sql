-- VIP expiry persistence and server-side download authorization.
-- Safe for existing users: only expired VIP flags are changed; balances and expiry dates remain intact.

create or replace function public._is_active_vip(p public.profiles) returns boolean
language sql stable as $$
  select p.is_vip = true and p.vip_expires_at is not null and p.vip_expires_at > now();
$$;

create or replace function public.unlock_download(p_target_id uuid, p_is_episode boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare prof public.profiles; v text; cost int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into prof from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  if not public._is_active_vip(prof) then raise exception 'VIP_REQUIRED'; end if;
  if p_is_episode then
    select download_url, coin_cost into v, cost from public.episodes where id = p_target_id;
  else
    select download_url, coin_cost into v, cost from public.movies where id = p_target_id;
  end if;
  if v is null or v = '' then raise exception 'NO_DOWNLOAD_AVAILABLE'; end if;
  if exists (select 1 from public.unlocked_downloads where user_id = prof.id and target_id = p_target_id) then
    return v;
  end if;
  if prof.coins < cost then raise exception 'INSUFFICIENT_COINS'; end if;
  update public.profiles set coins = coins - cost where id = prof.id;
  insert into public.unlocked_downloads(user_id, target_id, is_episode) values (prof.id, p_target_id, p_is_episode);
  return v;
end $$;

create or replace function public.expire_expired_vips() returns integer
language plpgsql security definer set search_path = public as $$
declare affected integer;
begin
  update public.profiles
     set is_vip = false
   where is_vip = true
     and vip_expires_at is not null
     and vip_expires_at <= now();
  get diagnostics affected = row_count;
  return affected;
end $$;

revoke all on function public.expire_expired_vips() from public, anon, authenticated;
grant execute on function public.expire_expired_vips() to service_role;

-- Enable the scheduled daily cleanup in Supabase.
create extension if not exists pg_cron;
do $$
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
end $$;
