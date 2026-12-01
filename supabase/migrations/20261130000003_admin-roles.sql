-- Deux niveaux d’administration : admin (complet) et manager (sans paramètres).
-- Le type enum historique est converti en texte pour rester compatible avec les projets déjà initialisés.
alter table public.profiles alter column role type text using role::text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','admin','manager'));

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','manager')) $$;
create or replace function public.is_full_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;

-- La lecture des profils est limitée au compte lui-même, sauf pour l’admin principal.
drop policy if exists profile_read_self on public.profiles;
create policy profile_read_self on public.profiles for select to authenticated using(id=auth.uid() or public.is_full_admin());

-- Seul l’admin principal peut modifier un rôle.
drop policy if exists profile_admin_update on public.profiles;
create policy profile_admin_update on public.profiles for update to authenticated using(public.is_full_admin()) with check(public.is_full_admin());

-- Les paramètres restent réservés à l’admin principal ; le manager peut gérer le reste.
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for all to authenticated using(public.is_full_admin()) with check(public.is_full_admin());
