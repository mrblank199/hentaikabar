-- One-time 1080p unlock for Free users.
-- A single coin purchase unlocks both 1080p streaming and download for that movie/episode.
-- Active VIP users can stream/download without spending coins. VIP-only access is not persisted,
-- so access ends when VIP expires unless the user separately paid to unlock with coins.

create or replace function public.unlock_1080p_access(
  p_target_id uuid,
  p_is_episode boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  prof public.profiles;
  v_stream text;
  v_download text;
  v_cost integer;
  v_is_vip boolean := false;
  v_unlocked boolean := false;
  v_charged integer := 0;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Serialize all purchases for this account to prevent double charging.
  select * into prof
    from public.profiles
   where id = v_uid
   for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if p_is_episode then
    select e.url_1080p, e.download_url, e.coin_cost
      into v_stream, v_download, v_cost
      from public.episodes e
     where e.id = p_target_id;
  else
    select m.url_1080p, m.download_url, m.coin_cost
      into v_stream, v_download, v_cost
      from public.movies m
     where m.id = p_target_id;
  end if;

  if not found then
    raise exception 'CONTENT_NOT_FOUND';
  end if;
  if v_stream is null or v_stream = '' then
    raise exception 'NO_1080P_AVAILABLE';
  end if;

  v_is_vip := public._is_active_vip(prof);

  select exists (
    select 1
      from public.unlocked_downloads ud
     where ud.user_id = v_uid
       and ud.target_id = p_target_id
       and ud.is_episode = p_is_episode
  ) into v_unlocked;

  if not v_is_vip and not v_unlocked then
    v_cost := greatest(coalesce(v_cost, 0), 0);

    if prof.coins < v_cost then
      raise exception 'COINS_INSUFFICIENT'
        using detail = format('required=%s;balance=%s', v_cost, prof.coins);
    end if;

    update public.profiles
       set coins = coins - v_cost
     where id = v_uid;

    insert into public.unlocked_downloads(user_id, target_id, is_episode)
    values (v_uid, p_target_id, p_is_episode)
    on conflict (user_id, target_id) do nothing;

    v_charged := v_cost;
    v_unlocked := true;
  end if;

  return jsonb_build_object(
    'stream_url', v_stream,
    'download_url', v_download,
    'coins_charged', v_charged,
    'already_unlocked', (v_unlocked and v_charged = 0 and not v_is_vip),
    'is_vip', v_is_vip
  );
end;
$function$;

-- Keep the legacy URL-returning RPCs safe too: VIP or a previously paid unlock is required.
create or replace function public.get_1080p_stream(
  p_target_id uuid,
  p_is_episode boolean default false
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  prof public.profiles;
  v text;
  v_allowed boolean := false;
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

  v_allowed := public._is_active_vip(prof) or exists (
    select 1
      from public.unlocked_downloads ud
     where ud.user_id = prof.id
       and ud.target_id = p_target_id
       and ud.is_episode = p_is_episode
  );

  if not v_allowed then
    raise exception '1080P_UNLOCK_REQUIRED';
  end if;

  if p_is_episode then
    select e.url_1080p into v from public.episodes e where e.id = p_target_id;
  else
    select m.url_1080p into v from public.movies m where m.id = p_target_id;
  end if;

  if v is null or v = '' then
    raise exception 'NO_1080P_AVAILABLE';
  end if;

  return v;
end;
$function$;

create or replace function public.unlock_download(
  p_target_id uuid,
  p_is_episode boolean default false
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  prof public.profiles;
  v text;
  v_allowed boolean := false;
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

  v_allowed := public._is_active_vip(prof) or exists (
    select 1
      from public.unlocked_downloads ud
     where ud.user_id = prof.id
       and ud.target_id = p_target_id
       and ud.is_episode = p_is_episode
  );

  if not v_allowed then
    raise exception '1080P_UNLOCK_REQUIRED';
  end if;

  if p_is_episode then
    select e.download_url into v from public.episodes e where e.id = p_target_id;
  else
    select m.download_url into v from public.movies m where m.id = p_target_id;
  end if;

  if v is null or v = '' then
    raise exception 'NO_DOWNLOAD_AVAILABLE';
  end if;

  return v;
end;
$function$;

revoke all on function public.unlock_1080p_access(uuid, boolean) from public, anon;
grant execute on function public.unlock_1080p_access(uuid, boolean) to authenticated;

revoke all on function public.get_1080p_stream(uuid, boolean) from public, anon;
grant execute on function public.get_1080p_stream(uuid, boolean) to authenticated;

revoke all on function public.unlock_download(uuid, boolean) from public, anon;
grant execute on function public.unlock_download(uuid, boolean) to authenticated;

