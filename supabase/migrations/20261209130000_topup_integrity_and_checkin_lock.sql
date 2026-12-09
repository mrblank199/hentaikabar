-- Hentai Kabar transaction integrity and settings alignment.
-- Keeps current rows and the existing VIP cron job.

begin;

insert into public.site_settings(key, value) values
  ('banner_ad_title',''),
  ('banner_ad_image',''),
  ('banner_ad_url',''),
  ('checkin_coins','1')
on conflict (key) do nothing;

-- Daily check-in must lock the profile row to prevent two simultaneous claims.
create or replace function public.daily_checkin()
returns integer
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Yangon')::date;
  prof public.profiles;
  v_reward integer := 1;
  v_val text;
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
  if prof.last_checkin_date = v_today then
    raise exception 'ALREADY_CHECKED_IN';
  end if;

  select value into v_val
    from public.site_settings
   where key = 'checkin_coins';

  if v_val is not null and v_val ~ '^[0-9]+$' then
    v_reward := greatest(1, least(v_val::integer, 1000));
  end if;

  update public.profiles
     set coins = coins + v_reward,
         last_checkin_date = v_today
   where id = v_uid;

  return v_reward;
end;
$function$;

revoke all on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated, service_role;

-- Validate package values on the server so clients cannot forge arbitrary coin/VIP quantities.
create or replace function public.validate_topup_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  expected_coins integer := 0;
  expected_days integer := 0;
  expected_price text;
  expected_label text;
  price_key text;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'INVALID_TOPUP_OWNER';
  end if;

  if new.kind = 'VIP' then
    if new.package_label = '7 Days VIP' then
      expected_days := 7; price_key := 'vip7_price'; expected_label := '7 Days VIP'; expected_price := '3,000 Ks';
    elsif new.package_label = '30 Days VIP' then
      expected_days := 30; price_key := 'vip30_price'; expected_label := '30 Days VIP'; expected_price := '10,000 Ks';
    else
      raise exception 'INVALID_VIP_PACKAGE';
    end if;
  elsif new.kind = 'COIN' then
    if new.package_label = '20 Coins' then
      expected_coins := 20; price_key := 'coin20_price'; expected_label := '20 Coins'; expected_price := '2,000 Ks';
    elsif new.package_label = '50 Coins' then
      expected_coins := 50; price_key := 'coin50_price'; expected_label := '50 Coins'; expected_price := '4,500 Ks';
    elsif new.package_label = '100 Coins' then
      expected_coins := 100; price_key := 'coin100_price'; expected_label := '100 Coins'; expected_price := '8,000 Ks';
    else
      raise exception 'INVALID_COIN_PACKAGE';
    end if;
  else
    raise exception 'INVALID_TOPUP_KIND';
  end if;

  select nullif(value, '') into expected_price
    from public.site_settings where key = price_key;
  if expected_price is null then
    if new.kind = 'VIP' and expected_days = 7 then expected_price := '3,000 Ks';
    elsif new.kind = 'VIP' then expected_price := '10,000 Ks';
    elsif expected_coins = 20 then expected_price := '2,000 Ks';
    elsif expected_coins = 50 then expected_price := '4,500 Ks';
    else expected_price := '8,000 Ks';
    end if;
  end if;

  if new.package_label <> expected_label
     or coalesce(new.coins, 0) <> expected_coins
     or coalesce(new.vip_days, 0) <> expected_days
     or coalesce(new.price, '') <> expected_price
     or new.status <> 'PENDING' then
    raise exception 'TOPUP_PACKAGE_MISMATCH';
  end if;

  if new.receipt_path is null
     or split_part(new.receipt_path, '/', 1) <> auth.uid()::text
     or position('/' in new.receipt_path) = 0 then
    raise exception 'INVALID_RECEIPT_PATH';
  end if;

  return new;
end;
$function$;

drop trigger if exists validate_topup_request_before_insert on public.topup_requests;
create trigger validate_topup_request_before_insert
before insert on public.topup_requests
for each row execute function public.validate_topup_request();

revoke all on function public.validate_topup_request() from public, anon, authenticated;

-- Reject must report missing/already-processed IDs instead of silently claiming success.
create or replace function public.reject_topup(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  r public.topup_requests;
begin
  if not (public.is_admin() or public.is_service()) then
    raise exception 'FORBIDDEN';
  end if;

  select * into r
    from public.topup_requests
   where id = p_request_id
   for update;

  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;
  if r.status <> 'PENDING' then
    raise exception 'ALREADY_PROCESSED';
  end if;

  update public.topup_requests
     set status = 'REJECTED'
   where id = r.id;
end;
$function$;

revoke all on function public.reject_topup(uuid) from public, anon;
grant execute on function public.reject_topup(uuid) to authenticated, service_role;

commit;
 then
    v_reward := greatest(1, least(v_val::integer, 1000));
  end if;

  update public.profiles
     set coins = coins + v_reward,
         last_checkin_date = v_today
   where id = v_uid;

  return v_reward;
end;
$function$;

revoke all on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated, service_role;

-- Validate package values on the server so clients cannot forge arbitrary coin/VIP quantities.
create or replace function public.validate_topup_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  expected_coins integer := 0;
  expected_days integer := 0;
  expected_price text;
  expected_label text;
  price_key text;
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'INVALID_TOPUP_OWNER';
  end if;

  if new.kind = 'VIP' then
    if new.package_label = '7 Days VIP' then
      expected_days := 7; price_key := 'vip7_price'; expected_label := '7 Days VIP'; expected_price := '3,000 Ks';
    elsif new.package_label = '30 Days VIP' then
      expected_days := 30; price_key := 'vip30_price'; expected_label := '30 Days VIP'; expected_price := '10,000 Ks';
    else
      raise exception 'INVALID_VIP_PACKAGE';
    end if;
  elsif new.kind = 'COIN' then
    if new.package_label = '20 Coins' then
      expected_coins := 20; price_key := 'coin20_price'; expected_label := '20 Coins'; expected_price := '2,000 Ks';
    elsif new.package_label = '50 Coins' then
      expected_coins := 50; price_key := 'coin50_price'; expected_label := '50 Coins'; expected_price := '4,500 Ks';
    elsif new.package_label = '100 Coins' then
      expected_coins := 100; price_key := 'coin100_price'; expected_label := '100 Coins'; expected_price := '8,000 Ks';
    else
      raise exception 'INVALID_COIN_PACKAGE';
    end if;
  else
    raise exception 'INVALID_TOPUP_KIND';
  end if;

  select nullif(value, '') into expected_price
    from public.site_settings where key = price_key;
  if expected_price is null then
    if new.kind = 'VIP' and expected_days = 7 then expected_price := '3,000 Ks';
    elsif new.kind = 'VIP' then expected_price := '10,000 Ks';
    elsif expected_coins = 20 then expected_price := '2,000 Ks';
    elsif expected_coins = 50 then expected_price := '4,500 Ks';
    else expected_price := '8,000 Ks';
    end if;
  end if;

  if new.package_label <> expected_label
     or coalesce(new.coins, 0) <> expected_coins
     or coalesce(new.vip_days, 0) <> expected_days
     or coalesce(new.price, '') <> expected_price
     or new.status <> 'PENDING' then
    raise exception 'TOPUP_PACKAGE_MISMATCH';
  end if;

  if new.receipt_path is null
     or split_part(new.receipt_path, '/', 1) <> auth.uid()::text
     or position('/' in new.receipt_path) = 0 then
    raise exception 'INVALID_RECEIPT_PATH';
  end if;

  return new;
end;
$function$;

drop trigger if exists validate_topup_request_before_insert on public.topup_requests;
create trigger validate_topup_request_before_insert
before insert on public.topup_requests
for each row execute function public.validate_topup_request();

revoke all on function public.validate_topup_request() from public, anon, authenticated;

-- Reject must report missing/already-processed IDs instead of silently claiming success.
create or replace function public.reject_topup(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  r public.topup_requests;
begin
  if not (public.is_admin() or public.is_service()) then
    raise exception 'FORBIDDEN';
  end if;

  select * into r
    from public.topup_requests
   where id = p_request_id
   for update;

  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;
  if r.status <> 'PENDING' then
    raise exception 'ALREADY_PROCESSED';
  end if;

  update public.topup_requests
     set status = 'REJECTED'
   where id = r.id;
end;
$function$;

revoke all on function public.reject_topup(uuid) from public, anon;
grant execute on function public.reject_topup(uuid) to authenticated, service_role;

commit;
