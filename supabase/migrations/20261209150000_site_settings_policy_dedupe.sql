-- Keep one SELECT policy and split admin writes by command to avoid
-- duplicate permissive-policy evaluation on site_settings.
drop policy if exists settings_admin_write on public.site_settings;
drop policy if exists settings_admin_insert on public.site_settings;
drop policy if exists settings_admin_update on public.site_settings;
drop policy if exists settings_admin_delete on public.site_settings;

create policy settings_admin_insert on public.site_settings
  for insert to authenticated
  with check (public.is_admin());

create policy settings_admin_update on public.site_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy settings_admin_delete on public.site_settings
  for delete to authenticated
  using (public.is_admin());
