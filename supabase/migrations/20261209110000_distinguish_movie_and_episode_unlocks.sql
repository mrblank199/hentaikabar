-- A purchased unlock belongs to either a movie or an episode.
-- Include is_episode in the primary key so UUID overlap cannot suppress an unlock.
alter table public.unlocked_downloads
  drop constraint unlocked_downloads_pkey;

alter table public.unlocked_downloads
  add constraint unlocked_downloads_pkey
  primary key (user_id, target_id, is_episode);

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
    on conflict (user_id, target_id, is_episode) do nothing;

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
