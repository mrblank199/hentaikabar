-- Hentai Kabar production access hardening.
-- Removes legacy permissive policies/grants left by earlier schema versions.
-- Preserves all user/content/payment rows and the existing VIP expiry schedule.

begin;

-- Remove legacy policies that OR together with the current restrictive policies.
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
drop policy if exists settings_admin_insert on public.site_settings;
drop policy if exists settings_admin_update on public.site_settings;
drop policy if exists settings_admin_delete on public.site_settings;

-- Recreate the intended least-privilege policy set.
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy movies_admin_all on public.movies
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy episodes_admin_all on public.episodes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy topup_select on public.topup_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy topup_insert on public.topup_requests
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'PENDING');

create policy unlocked_select on public.unlocked_downloads
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy watchlist_select on public.watchlist
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy watchlist_insert on public.watchlist
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy watchlist_delete on public.watchlist
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy mreq_select on public.movie_requests
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy mreq_insert on public.movie_requests
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'PENDING');

create policy mreq_admin_update on public.movie_requests
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy settings_select on public.site_settings
  for select to anon, authenticated
  using (true);

create policy settings_admin_insert on public.site_settings
  for insert to authenticated
  with check (public.is_admin());

create policy settings_admin_update on public.site_settings
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy settings_admin_delete on public.site_settings
  for delete to authenticated
  using (public.is_admin());

-- RLS is not enough: remove legacy table grants as well.
revoke all on table
  public.profiles, public.movies, public.episodes, public.topup_requests,
  public.unlocked_downloads, public.watchlist, public.movie_requests,
  public.site_settings
from public, anon, authenticated;

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.movies, public.episodes to authenticated;
grant select, insert on public.topup_requests to authenticated;
grant select on public.unlocked_downloads to authenticated;
grant select, insert, delete on public.watchlist to authenticated;
grant select, insert, update on public.movie_requests to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

-- Only the safe projection views are available to unauthenticated visitors.
revoke all on public.public_movies, public.public_episodes from public, anon, authenticated;
grant select on public.public_movies, public.public_episodes to anon, authenticated;

-- Remove unnecessary PUBLIC execution on user RPCs.
revoke all on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Top-up decisions must be made by an authenticated admin or the service-role bot.
revoke all on function public.approve_topup(uuid) from public, anon;
revoke all on function public.reject_topup(uuid) from public, anon;
grant execute on function public.approve_topup(uuid) to authenticated, service_role;
grant execute on function public.reject_topup(uuid) to authenticated, service_role;

-- Coin/VIP administration remains bot/service-role only.
revoke all on function public.admin_adjust_coins(text, integer) from public, anon, authenticated;
revoke all on function public.admin_add_vip_days(text, integer) from public, anon, authenticated;
grant execute on function public.admin_adjust_coins(text, integer) to service_role;
grant execute on function public.admin_add_vip_days(text, integer) to service_role;

commit;
