-- Fichier généré par scripts/build-setup-all.mjs — ne pas modifier à la main.
-- Exécute les migrations dans l’ordre puis les données de départ.

-- ===== supabase/migrations/20261129000000_savora.sql =====
create extension if not exists pgcrypto;
create type public.app_role as enum ('customer','admin');
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade, role public.app_role not null default 'customer', display_name text, created_at timestamptz not null default now());
create or replace function public.handle_user_profile() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,role) values(new.id,'customer') on conflict(id) do nothing; return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_user_profile();
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
create table public.categories(id uuid primary key default gen_random_uuid(),name text not null,kind text not null check(kind in ('product','content')),slug text,created_at timestamptz not null default now(),unique(name,kind));
create table public.products(id uuid primary key default gen_random_uuid(),title text not null,slug text unique not null,product_type text not null check(product_type in ('formation','ebook','pastry')),price_xof integer not null check(price_xof>0),category_id uuid not null references public.categories(id),description text not null default '',cover_url text,status text not null default 'draft' check(status in ('draft','published')),video_provider text,video_asset_id text,ebook_asset_path text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),check(product_type<>'ebook' or ebook_asset_path is null or ebook_asset_path not like 'http%'));
create table public.lessons(id uuid primary key default gen_random_uuid(),product_id uuid not null references public.products(id) on delete cascade,title text not null,position integer not null default 1,video_provider text not null,video_asset_id text not null,is_preview boolean not null default false,created_at timestamptz not null default now(),unique(product_id,position));
create table public.contents(id uuid primary key default gen_random_uuid(),title text not null,slug text unique not null,kind text not null check(kind in ('article','vlog')),category_id uuid not null references public.categories(id),body text not null,cover_url text,status text not null default 'draft' check(status in ('draft','published')),created_at timestamptz not null default now());
create table public.app_settings(key text primary key,value jsonb not null default '{}',updated_at timestamptz not null default now());
create table public.orders(id uuid primary key default gen_random_uuid(),customer_id uuid not null references auth.users(id),status text not null default 'pending' check(status in ('pending','paid','failed','refunded')),amount_xof integer not null check(amount_xof>0),currency text not null default 'XOF' check(currency='XOF'),customer_email text not null,customer_phone text not null,created_at timestamptz not null default now(),paid_at timestamptz);
create table public.order_items(id uuid primary key default gen_random_uuid(),order_id uuid not null references public.orders(id) on delete cascade,product_id uuid not null references public.products(id),title_snapshot text not null,unit_price_xof integer not null check(unit_price_xof>0),quantity integer not null check(quantity between 1 and 20));
create table public.payments(id uuid primary key default gen_random_uuid(),order_id uuid not null unique references public.orders(id),provider text not null default 'fedapay',provider_transaction_id text unique,status text not null default 'pending',method text not null,amount_xof integer not null,currency text not null default 'XOF',created_at timestamptz not null default now(),confirmed_at timestamptz);
create table public.user_entitlements(id uuid primary key default gen_random_uuid(),customer_id uuid not null references auth.users(id),order_id uuid not null references public.orders(id),product_id uuid not null references public.products(id),product_title text not null,product_type text not null,created_at timestamptz not null default now(),unique(customer_id,product_id));
create table public.customers(id uuid primary key references auth.users(id),phone text,email text,created_at timestamptz not null default now());
create index orders_customer_idx on public.orders(customer_id,created_at desc);create index contents_public_idx on public.contents(status,kind,category_id);create index products_public_idx on public.products(status,product_type);
create or replace function public.mark_order_paid(p_order_id uuid,p_transaction_id text) returns void language plpgsql security definer set search_path=public as $$ declare o public.orders%rowtype; begin select * into o from public.orders where id=p_order_id for update; if not found then raise exception 'order_not_found'; end if; if o.status='paid' then return; end if; update public.orders set status='paid',paid_at=now() where id=o.id; update public.payments set status='approved',provider_transaction_id=p_transaction_id,confirmed_at=now() where order_id=o.id; insert into public.user_entitlements(customer_id,order_id,product_id,product_title,product_type) select o.customer_id,o.id,p.id,p.title,p.product_type from public.order_items i join public.products p on p.id=i.product_id where i.order_id=o.id and p.product_type in ('ebook','formation') on conflict(customer_id,product_id) do nothing; end $$;
revoke all on function public.mark_order_paid(uuid,text) from public,anon,authenticated; grant execute on function public.mark_order_paid(uuid,text) to service_role;
create view public.purchase_access with (security_invoker=true) as select id,customer_id,order_id,product_id,product_title,product_type,created_at from public.user_entitlements;
alter table public.profiles enable row level security;alter table public.categories enable row level security;alter table public.products enable row level security;alter table public.lessons enable row level security;alter table public.contents enable row level security;alter table public.app_settings enable row level security;alter table public.orders enable row level security;alter table public.order_items enable row level security;alter table public.payments enable row level security;alter table public.user_entitlements enable row level security;alter table public.customers enable row level security;
create policy profile_read_self on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());create policy profile_admin_update on public.profiles for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy categories_read on public.categories for select to anon,authenticated using(true);create policy categories_admin on public.categories for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy products_public on public.products for select to anon,authenticated using(status='published');create policy products_admin on public.products for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy lessons_preview on public.lessons for select to anon,authenticated using(is_preview and exists(select 1 from public.products p where p.id=product_id and p.status='published'));create policy lessons_admin on public.lessons for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy contents_public on public.contents for select to anon,authenticated using(status='published');create policy contents_admin on public.contents for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy settings_public on public.app_settings for select to anon,authenticated using(key='business');create policy settings_admin on public.app_settings for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy orders_owner_read on public.orders for select to authenticated using(customer_id=auth.uid() or public.is_admin());create policy orders_admin on public.orders for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy items_owner_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_admin())));create policy items_admin on public.order_items for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy payments_owner_read on public.payments for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_admin())));create policy payments_admin on public.payments for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy entitlements_owner_read on public.user_entitlements for select to authenticated using(customer_id=auth.uid() or public.is_admin());create policy entitlements_admin on public.user_entitlements for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy customers_owner_read on public.customers for select to authenticated using(id=auth.uid() or public.is_admin());create policy customers_owner_edit on public.customers for update to authenticated using(id=auth.uid() or public.is_admin()) with check(id=auth.uid() or public.is_admin());
insert into storage.buckets(id,name,public) values('ebooks-private','ebooks-private',false) on conflict(id) do nothing;
create policy ebook_owner_read on storage.objects for select to authenticated using(bucket_id='ebooks-private' and public.is_admin());
create policy ebook_admin_insert on storage.objects for insert to authenticated with check(bucket_id='ebooks-private' and public.is_admin());
create policy ebook_admin_delete on storage.objects for delete to authenticated using(bucket_id='ebooks-private' and public.is_admin());

-- ===== supabase/migrations/20261130000000_client-space.sql =====
-- Espace client : suivi des leçons terminées et progression par formation.
create table if not exists public.lesson_progress(
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(customer_id, lesson_id)
);
create index if not exists lesson_progress_customer_idx on public.lesson_progress(customer_id, product_id);

alter table public.lesson_progress enable row level security;
create policy lesson_progress_owner on public.lesson_progress for all to authenticated
  using(customer_id=auth.uid() or public.is_admin())
  with check(customer_id=auth.uid() or public.is_admin());

-- Lecture réservée au propriétaire d'une formation (les leçons non-aperçu ne sont pas lisibles par le client).
create or replace function public.get_course_progress(p_product_id uuid)
returns table(total integer, completed integer)
language sql stable security definer set search_path=public as $$
  select
    case when exists(select 1 from public.user_entitlements e where e.customer_id=auth.uid() and e.product_id=p_product_id)
      then (select count(*)::integer from public.lessons l where l.product_id=p_product_id) else 0 end,
    case when exists(select 1 from public.user_entitlements e where e.customer_id=auth.uid() and e.product_id=p_product_id)
      then (select count(*)::integer from public.lesson_progress pr where pr.customer_id=auth.uid() and pr.product_id=p_product_id and pr.completed) else 0 end;
$$;
revoke all on function public.get_course_progress(uuid) from public,anon;
grant execute on function public.get_course_progress(uuid) to authenticated;

-- ===== supabase/migrations/20261130000001_grants.sql =====
-- Privilèges PostgreSQL complémentaires : les politiques RLS ne suffisent pas,
-- la table doit aussi être accessible au rôle qui appelle l'API PostgREST.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories, public.products, public.lessons, public.contents, public.app_settings to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items, public.payments, public.user_entitlements, public.purchase_access, public.customers, public.lesson_progress to authenticated;

-- L'administration modifie le catalogue via le navigateur (RLS réservé aux admins).
grant insert, update, delete on public.categories, public.products, public.lessons, public.contents, public.app_settings to authenticated;
-- Le client tient sa progression à jour depuis l'espace client (RLS propriétaire).
grant insert, update, delete on public.lesson_progress to authenticated;
grant update on public.profiles to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ===== supabase/migrations/20261130000002_client-signup.sql =====
-- Inscription client : profil, fiche client et commandes enregistrées avant activation du paiement.
create or replace function public.handle_user_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,role,display_name)
  values(new.id,'customer',nullif(new.raw_user_meta_data->>'display_name',''))
  on conflict(id) do nothing;
  return new;
end $$;

create or replace function public.handle_user_customer() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.customers(id,email,phone)
  values(new.id,new.email,nullif(new.raw_user_meta_data->>'phone',''))
  on conflict(id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_customer on auth.users;
create trigger on_auth_user_customer after insert on auth.users for each row execute function public.handle_user_customer();

-- Crée une commande « en attente » sans paiement : les prix sont relus côté base,
-- le navigateur ne peut pas les modifier.
create or replace function public.create_client_order(p_items jsonb,p_phone text,p_email text)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_order_id uuid;
  v_amount integer := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_lines jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'connexion requise'; end if;
  if nullif(trim(coalesce(p_phone,'')),'') is null then raise exception 'téléphone requis'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then raise exception 'panier invalide'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := nullif(v_item->>'quantity','')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'quantité invalide'; end if;
    select * into v_product from public.products where slug = v_item->>'slug' and status = 'published';
    if not found then raise exception 'produit indisponible'; end if;
    v_amount := v_amount + v_product.price_xof * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'product_id',v_product.id,
      'title_snapshot',v_product.title,
      'unit_price_xof',v_product.price_xof,
      'quantity',v_qty
    );
  end loop;
  insert into public.orders(customer_id,status,amount_xof,customer_email,customer_phone)
  values(auth.uid(),'pending',v_amount,
    coalesce(nullif(trim(coalesce(p_email,'')),''),(select email from auth.users where id=auth.uid())),
    trim(p_phone))
  returning id into v_order_id;
  insert into public.order_items(order_id,product_id,title_snapshot,unit_price_xof,quantity)
  select v_order_id,(line->>'product_id')::uuid,line->>'title_snapshot',(line->>'unit_price_xof')::integer,(line->>'quantity')::integer
  from jsonb_array_elements(v_lines) line;
  return v_order_id;
end $$;

revoke all on function public.create_client_order(jsonb,text,text) from public,anon;
grant execute on function public.create_client_order(jsonb,text,text) to authenticated;

-- ===== supabase/migrations/20261130000003_admin-roles.sql =====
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

-- ===== supabase/migrations/20261130000004_reviews-video-orders.sql =====
-- Avis clients, vidéos uploadées, gestion commandes admin.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  message text not null check (char_length(message) between 5 and 800),
  status text not null default 'published' check (status in ('pending','published','hidden')),
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews for select to anon,authenticated using (status='published' or customer_id=auth.uid() or public.is_admin());
drop policy if exists reviews_owner_insert on public.reviews;
create policy reviews_owner_insert on public.reviews for insert to authenticated with check (customer_id=auth.uid());
drop policy if exists reviews_owner_update on public.reviews;
create policy reviews_owner_update on public.reviews for update to authenticated using (customer_id=auth.uid() or public.is_admin()) with check (customer_id=auth.uid() or public.is_admin());
drop policy if exists reviews_admin_delete on public.reviews;
create policy reviews_admin_delete on public.reviews for delete to authenticated using (public.is_admin());

-- Vidéos de formation uploadées directement (Supabase Storage) + aperçu gratuit.
alter table public.products add column if not exists video_asset_path text;
alter table public.products add column if not exists preview_video_path text;
alter table public.lessons add column if not exists video_asset_path text;
alter table public.lessons add column if not exists preview_seconds integer check (preview_seconds is null or preview_seconds between 5 and 600);

insert into storage.buckets(id,name,public) values ('course-videos-private','course-videos-private',false) on conflict(id) do nothing;
drop policy if exists course_video_admin_insert on storage.objects;
create policy course_video_admin_insert on storage.objects for insert to authenticated with check (bucket_id='course-videos-private' and public.is_admin());
drop policy if exists course_video_admin_select on storage.objects;
create policy course_video_admin_select on storage.objects for select to authenticated using (bucket_id='course-videos-private' and public.is_admin());
drop policy if exists course_video_admin_delete on storage.objects;
create policy course_video_admin_delete on storage.objects for delete to authenticated using (bucket_id='course-videos-private' and public.is_admin());
drop policy if exists course_video_preview_read on storage.objects;
create policy course_video_preview_read on storage.objects for select to anon,authenticated using (bucket_id='course-videos-private' and (storage.foldername(name))[1]='preview');

-- Commandes: admin peut valider/annuler; statut annulé autorisé.
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('pending','paid','failed','refunded','cancelled'));

create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('pending','paid','cancelled','refunded','failed') then raise exception 'invalid_status'; end if;
  select * into o from public.orders where id=p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if p_status='paid' then
    perform public.mark_order_paid(p_order_id, 'manual-admin');
    return;
  end if;
  update public.orders set status=p_status, paid_at = case when p_status='paid' then now() else paid_at end where id=p_order_id;
  if p_status in ('cancelled','refunded','failed') then
    delete from public.user_entitlements where order_id=p_order_id;
  end if;
end $$;
revoke all on function public.admin_set_order_status(uuid,text) from public,anon;
grant execute on function public.admin_set_order_status(uuid,text) to authenticated;

grant select, insert, update, delete on public.reviews to authenticated;
grant select on public.reviews to anon;

-- ===== supabase/migrations/20261130000005_free-ebooks-video-access.sql =====
-- Ebooks gratuits téléchargeables, accès vidéo complet sécurisé, prix 0 autorisé.

alter table public.products drop constraint if exists products_price_xof_check;
alter table public.products add constraint products_price_xof_check check (price_xof >= 0);

-- Permettre téléchargement public des ebooks gratuits publiés via signed URL (fonction côté serveur utilisera service role),
-- et lecture des aperçus vidéo déjà couverte par policy preview.

-- Admin peut lire toutes les commandes y compris cancelled (déjà couvert par is_admin policies).

-- ===== supabase/migrations/20261203000000_audit-hardening.sql =====
-- Durcissement des avis et clarification des politiques de stockage.
-- Corrige les écarts relevés lors de l'audit du 2026-12-03.

-- 1. Les avis sont modérés : rien n'est publié sans validation de l'atelier.
alter table public.reviews alter column status set default 'pending';

-- 2. Lecture publique limitée aux avis publiés ; l'auteur voit toujours le sien.
drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews for select to anon,authenticated
  using (status='published' or customer_id=auth.uid() or public.is_admin());

-- 3. Un client ne peut créer qu'un avis en attente : il ne s'auto-publie pas.
drop policy if exists reviews_owner_insert on public.reviews;
create policy reviews_owner_insert on public.reviews for insert to authenticated
  with check (customer_id=auth.uid() and status='pending');

-- 4. Seul un administrateur peut changer le statut d'un avis.
drop policy if exists reviews_owner_update on public.reviews;
drop policy if exists reviews_admin_update on public.reviews;
create policy reviews_admin_update on public.reviews for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create index if not exists reviews_status_created_idx on public.reviews(status, created_at desc);

-- 5. La politique de lecture des e-books est réservée aux administrateurs malgré
--    son ancien nom : on la renomme pour que le nom reflète le comportement.
--    Sur Supabase hébergé, storage.objects appartient à supabase_storage_admin :
--    le rôle postgres ne peut pas la renommer. Le renommage est alors ignoré,
--    la politique garde son ancien nom mais son comportement reste inchangé.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname='storage' and tablename='objects' and policyname='ebook_owner_read'
  ) then
    begin
      alter policy ebook_owner_read on storage.objects rename to ebook_admin_read;
    exception
      when insufficient_privilege then
        raise notice 'ebook_owner_read non renommée : rôle non propriétaire de storage.objects';
    end;
  end if;
end $$;

-- ===== supabase/migrations/20261204000000_reviews-service-grant.sql =====
-- Le rôle service_role doit pouvoir lire et modérer les avis côté serveur.
-- La table reviews a été créée après la migration de grants globale : le
-- « grant all on all tables » ne couvrait donc pas cette table. On applique
-- explicitement le privilège manquant, sans élargir l'accès aux autres rôles.
grant select, insert, update, delete on public.reviews to service_role;

-- ===== supabase/migrations/20261204000006_product-images-bucket.sql =====
﻿-- Bucket public pour images de couverture produits/e-books/formations
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict(id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects for select to anon,authenticated using (bucket_id='product-images');
drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated with check (bucket_id='product-images' and public.is_admin());
drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete on storage.objects for delete to authenticated using (bucket_id='product-images' and public.is_admin());
notify pgrst,'reload schema';

-- ===== supabase/migrations/20261207000000_course-modules.sql =====
-- Cours en ligne : modules, leçons enrichies et progression détaillée.
-- Migration additive. À appliquer dans le SQL Editor Supabase.
-- Les écritures de progression passent uniquement par les RPC security definer.

begin;

-- 1. Modules de formation -----------------------------------------------------

create table if not exists public.course_sections (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  title text not null,
  position integer not null default 1 check (position >= 1),
  created_at timestamptz not null default now(),
  unique (product_id, position)
);

create index if not exists course_sections_product_idx
  on public.course_sections(product_id, position);

-- 2. Enrichissement des leçons ------------------------------------------------

alter table public.lessons
  add column if not exists section_id uuid references public.course_sections(id) on delete cascade,
  add column if not exists description text,
  add column if not exists duration_seconds integer,
  add column if not exists updated_at timestamptz not null default now();

alter table public.lessons
  drop constraint if exists lessons_duration_seconds_check;
alter table public.lessons
  add constraint lessons_duration_seconds_check
  check (duration_seconds is null or duration_seconds between 0 and 86400);

-- Backfill : un module « Programme » par formation ayant déjà des leçons.
insert into public.course_sections(product_id, title, position)
select distinct l.product_id, 'Programme', 1
from public.lessons l
where not exists (
  select 1 from public.course_sections s where s.product_id = l.product_id
)
on conflict (product_id, position) do nothing;

update public.lessons l
set section_id = s.id
from public.course_sections s
where l.section_id is null
  and s.product_id = l.product_id
  and s.position = 1;

alter table public.lessons alter column section_id set not null;

create index if not exists lessons_section_idx
  on public.lessons(section_id, position);

-- 3. Progression détaillée ----------------------------------------------------

alter table public.lesson_progress
  add column if not exists position_seconds integer not null default 0,
  add column if not exists last_viewed_at timestamptz,
  add column if not exists completed_at timestamptz;

alter table public.lesson_progress
  drop constraint if exists lesson_progress_position_seconds_check;
alter table public.lesson_progress
  add constraint lesson_progress_position_seconds_check
  check (position_seconds >= 0);

-- Les identifiants de démonstration ne correspondent à aucune vidéo réelle.
-- Un éventuel fichier déjà téléversé (`video_asset_path`) est conservé.
update public.lessons
set video_provider = 'upload',
    video_asset_id = ''
where video_asset_id like 'demo-%';

-- 4. RLS des modules ----------------------------------------------------------

alter table public.course_sections enable row level security;

drop policy if exists course_sections_public on public.course_sections;
create policy course_sections_public on public.course_sections
  for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_id and p.status = 'published'
  ));

drop policy if exists course_sections_admin on public.course_sections;
create policy course_sections_admin on public.course_sections
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 5. Progression : lecture propriétaire, écriture uniquement via RPC. ----------

drop policy if exists lesson_progress_owner on public.lesson_progress;
drop policy if exists lesson_progress_select_owner on public.lesson_progress;
create policy lesson_progress_select_owner on public.lesson_progress
  for select to authenticated
  using (customer_id = auth.uid() or public.is_admin());

revoke all on public.lesson_progress from anon;
revoke insert, update, delete on public.lesson_progress from authenticated;
grant select on public.lesson_progress to authenticated;

-- 6. Accès à une formation ----------------------------------------------------

create or replace function public.has_course_access(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and exists (
      select 1
      from public.products p
      where p.id = p_product_id
        and (
          public.is_admin()
          or (
            p.status = 'published'
            and (
              p.price_xof = 0
              or exists (
                select 1
                from public.user_entitlements e
                join public.orders o on o.id = e.order_id
                where e.customer_id = auth.uid()
                  and e.product_id = p.id
                  and o.status = 'paid'
              )
            )
          )
        )
    );
$$;

revoke all on function public.has_course_access(uuid) from public, anon, authenticated;

-- 7. Programme et progression -------------------------------------------------

create or replace function public.get_course_curriculum(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_has_access boolean;
begin
  select * into v_product
  from public.products
  where id = p_product_id;

  if not found then
    return null;
  end if;

  if v_product.status <> 'published' and not public.is_admin() then
    return null;
  end if;

  v_has_access := public.has_course_access(p_product_id);

  return jsonb_build_object(
    'product', jsonb_build_object(
      'id', v_product.id,
      'title', v_product.title,
      'slug', v_product.slug,
      'description', v_product.description,
      'cover_url', v_product.cover_url,
      'price_xof', v_product.price_xof,
      'status', v_product.status,
      'has_access', v_has_access,
      'has_full_video', (
        v_product.video_asset_path is not null
        or coalesce(v_product.video_asset_id, '') <> ''
      )
    ),
    'sections', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'title', s.title,
          'position', s.position,
          'lessons', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', l.id,
                'title', l.title,
                'description', case
                  when l.is_preview or v_has_access then l.description
                  else null
                end,
                'position', l.position,
                'duration_seconds', l.duration_seconds,
                'is_preview', l.is_preview,
                'has_video', (
                  l.video_asset_path is not null
                  or coalesce(l.video_asset_id, '') <> ''
                  or (l.is_preview and v_product.preview_video_path is not null)
                ),
                'completed', coalesce(pr.completed, false),
                'position_seconds', coalesce(pr.position_seconds, 0),
                'last_viewed_at', pr.last_viewed_at
              )
              order by l.position
            )
            from public.lessons l
            left join public.lesson_progress pr
              on pr.lesson_id = l.id
             and pr.customer_id = auth.uid()
            where l.section_id = s.id
          ), '[]'::jsonb)
        )
        order by s.position
      )
      from public.course_sections s
      where s.product_id = p_product_id
    ), '[]'::jsonb),
    'progress', jsonb_build_object(
      'total', (
        select count(*)::integer
        from public.lessons
        where product_id = p_product_id
      ),
      'completed', case
        when v_has_access then (
          select count(*)::integer
          from public.lesson_progress
          where customer_id = auth.uid()
            and product_id = p_product_id
            and completed
        )
        else 0
      end
    )
  );
end;
$$;

revoke all on function public.get_course_curriculum(uuid) from public;
grant execute on function public.get_course_curriculum(uuid) to anon, authenticated;

-- 8. Marquer une leçon terminée ----------------------------------------------

create or replace function public.set_lesson_completed(p_lesson_id uuid, p_completed boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lesson public.lessons%rowtype;
  v_total integer;
  v_completed integer;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  select * into v_lesson
  from public.lessons
  where id = p_lesson_id;

  if not found then
    raise exception 'Leçon introuvable';
  end if;

  if not public.has_course_access(v_lesson.product_id) then
    raise exception 'Achat confirmé requis';
  end if;

  insert into public.lesson_progress(
    customer_id, product_id, lesson_id, completed, completed_at, updated_at
  )
  values (
    auth.uid(),
    v_lesson.product_id,
    p_lesson_id,
    coalesce(p_completed, false),
    case when coalesce(p_completed, false) then now() else null end,
    now()
  )
  on conflict (customer_id, lesson_id) do update
    set completed = excluded.completed,
        completed_at = case
          when excluded.completed then coalesce(lesson_progress.completed_at, now())
          else null
        end,
        updated_at = now();

  select count(*)::integer into v_total
  from public.lessons
  where product_id = v_lesson.product_id;

  select count(*)::integer into v_completed
  from public.lesson_progress
  where customer_id = auth.uid()
    and product_id = v_lesson.product_id
    and completed;

  return jsonb_build_object('total', v_total, 'completed', v_completed);
end;
$$;

revoke all on function public.set_lesson_completed(uuid, boolean) from public, anon;
grant execute on function public.set_lesson_completed(uuid, boolean) to authenticated;

-- 9. Sauvegarder la position de lecture ---------------------------------------

create or replace function public.save_lesson_position(p_lesson_id uuid, p_position_seconds integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lesson public.lessons%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise';
  end if;

  select * into v_lesson
  from public.lessons
  where id = p_lesson_id;

  if not found then
    raise exception 'Leçon introuvable';
  end if;

  if not public.has_course_access(v_lesson.product_id) then
    raise exception 'Achat confirmé requis';
  end if;

  insert into public.lesson_progress(
    customer_id, product_id, lesson_id, position_seconds, last_viewed_at, updated_at
  )
  values (
    auth.uid(),
    v_lesson.product_id,
    p_lesson_id,
    greatest(0, least(coalesce(p_position_seconds, 0), 86400)),
    now(),
    now()
  )
  on conflict (customer_id, lesson_id) do update
    set position_seconds = excluded.position_seconds,
        last_viewed_at = now(),
        updated_at = now();
end;
$$;

revoke all on function public.save_lesson_position(uuid, integer) from public, anon;
grant execute on function public.save_lesson_position(uuid, integer) to authenticated;

-- 10. Réordonnancement admin --------------------------------------------------

create or replace function public.reorder_course_content(
  p_product_id uuid,
  p_section_ids uuid[],
  p_lesson_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_section_count integer;
  v_lesson_count integer;
begin
  if not public.is_admin() then
    raise exception 'Accès refusé';
  end if;

  select count(*)::integer into v_section_count
  from public.course_sections
  where product_id = p_product_id;

  if v_section_count <> coalesce(array_length(p_section_ids, 1), 0) then
    raise exception 'Liste des modules incomplète';
  end if;

  if (
    select count(distinct t.id)
    from unnest(p_section_ids) as t(id)
  ) <> v_section_count then
    raise exception 'Liste des modules incomplète ou dupliquée';
  end if;

  if exists (
    select 1
    from unnest(p_section_ids) as t(id)
    where not exists (
      select 1 from public.course_sections s
      where s.id = t.id and s.product_id = p_product_id
    )
  ) then
    raise exception 'Module hors de cette formation';
  end if;

  select count(*)::integer into v_lesson_count
  from public.lessons
  where product_id = p_product_id;

  if v_lesson_count <> coalesce(array_length(p_lesson_ids, 1), 0) then
    raise exception 'Liste des leçons incomplète';
  end if;

  if (
    select count(distinct t.id)
    from unnest(p_lesson_ids) as t(id)
  ) <> v_lesson_count then
    raise exception 'Liste des leçons incomplète ou dupliquée';
  end if;

  if exists (
    select 1
    from unnest(p_lesson_ids) as t(id)
    where not exists (
      select 1 from public.lessons l
      where l.id = t.id and l.product_id = p_product_id
    )
  ) then
    raise exception 'Leçon hors de cette formation';
  end if;

  update public.course_sections
  set position = position + 100000
  where product_id = p_product_id;

  update public.lessons
  set position = position + 100000
  where product_id = p_product_id;

  for i in 1..coalesce(array_length(p_section_ids, 1), 0) loop
    update public.course_sections
    set position = i
    where id = p_section_ids[i] and product_id = p_product_id;
  end loop;

  for i in 1..coalesce(array_length(p_lesson_ids, 1), 0) loop
    update public.lessons
    set position = i
    where id = p_lesson_ids[i] and product_id = p_product_id;
  end loop;
end;
$$;

revoke all on function public.reorder_course_content(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.reorder_course_content(uuid, uuid[], uuid[]) to authenticated;

-- 11. Progression globale : couvre aussi les formations gratuites -------------

create or replace function public.get_course_progress(p_product_id uuid)
returns table(total integer, completed integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    case when public.has_course_access(p_product_id)
      then (select count(*)::integer from public.lessons l where l.product_id = p_product_id)
      else 0
    end,
    case when public.has_course_access(p_product_id)
      then (
        select count(*)::integer
        from public.lesson_progress pr
        where pr.customer_id = auth.uid()
          and pr.product_id = p_product_id
          and pr.completed
      )
      else 0
    end;
$$;

revoke all on function public.get_course_progress(uuid) from public, anon;
grant execute on function public.get_course_progress(uuid) to authenticated;

-- 12. Droits des modules ------------------------------------------------------

revoke all on public.course_sections from anon, authenticated;
grant select on public.course_sections to anon, authenticated;
grant insert, update, delete on public.course_sections to authenticated;

commit;

-- ===== supabase/migrations/20261208000000_course-sections-service-grant.sql =====
-- La table course_sections a été créée après le grant global accordé à
-- service_role. PostgREST refuse donc au rôle serveur l'accès à cette table.
-- Les futures tables devront recevoir le même grant explicitement.
grant all on public.course_sections to service_role;

-- ===== supabase/migrations/20261216000000_content_video.sql =====
-- Journal public : média vidéo d'un vlog (chemin Storage ou lien externe).
-- Migration additive. À appliquer dans le SQL Editor Supabase.
alter table public.contents add column if not exists video_url text;
notify pgrst, 'reload schema';

-- ===== supabase/migrations/20261216000001_product-images-policies.sql =====
-- Bucket public des images de couverture : réaffirmer les politiques Storage.
-- La migration 20261204000006 a créé le bucket, mais l'insertion admin échoue
-- en production (« new row violates row-level security policy »).
-- Idempotent. À appliquer dans le SQL Editor Supabase.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict(id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects for select to anon,authenticated
  using (bucket_id='product-images');

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id='product-images' and public.is_admin());

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id='product-images' and public.is_admin());

notify pgrst, 'reload schema';

-- ===== supabase/migrations/20261218000000_manual-order-payment-fix.sql =====
-- Correction de la validation manuelle d'une commande dont le paiement n'a pas abouti.
-- `admin_set_order_status(..., 'paid')` passait la constante 'manual-admin' à
-- `mark_order_paid`, qui l'écrivait dans payments.provider_transaction_id (contrainte
-- unique) : collision dès qu'un paiement portait déjà cette valeur, et perte de la
-- référence FedaPay d'origine. La validation manuelle transmet désormais null et
-- `mark_order_paid` conserve la référence fournisseur existante.
-- Idempotent. À appliquer dans le SQL Editor Supabase.

create or replace function public.mark_order_paid(p_order_id uuid,p_transaction_id text) returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
  select * into o from public.orders where id=p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.status='paid' then return; end if;
  update public.orders set status='paid',paid_at=now() where id=o.id;
  update public.payments set status='approved',provider_transaction_id=coalesce(p_transaction_id,provider_transaction_id),confirmed_at=now() where order_id=o.id;
  insert into public.user_entitlements(customer_id,order_id,product_id,product_title,product_type) select o.customer_id,o.id,p.id,p.title,p.product_type from public.order_items i join public.products p on p.id=i.product_id where i.order_id=o.id and p.product_type in ('ebook','formation') on conflict(customer_id,product_id) do nothing;
end $$;
revoke all on function public.mark_order_paid(uuid,text) from public,anon,authenticated; grant execute on function public.mark_order_paid(uuid,text) to service_role;

create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns void language plpgsql security definer set search_path=public as $$
declare o public.orders%rowtype;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('pending','paid','cancelled','refunded','failed') then raise exception 'invalid_status'; end if;
  select * into o from public.orders where id=p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if p_status='paid' then
    perform public.mark_order_paid(p_order_id, null::text);
    return;
  end if;
  update public.orders set status=p_status, paid_at = case when p_status='paid' then now() else paid_at end where id=p_order_id;
  if p_status in ('cancelled','refunded','failed') then
    delete from public.user_entitlements where order_id=p_order_id;
  end if;
end $$;
revoke all on function public.admin_set_order_status(uuid,text) from public,anon;
grant execute on function public.admin_set_order_status(uuid,text) to authenticated;

notify pgrst, 'reload schema';

-- ===== supabase/seed.sql =====
-- Données de départ facultatives : catalogue public, journal et paramètres.
-- À appliquer après la migration : supabase db seed (CLI) ou SQL Editor.
insert into public.categories(name,kind,slug) values
  ('Pâtisserie','product','patisserie'),
  ('Formations','product','formations'),
  ('E-books','product','ebooks'),
  ('Techniques','content','techniques'),
  ('Conseils','content','conseils'),
  ('Coulisses','content','coulisses')
on conflict(name,kind) do nothing;

insert into public.products(title,slug,product_type,price_xof,category_id,description,cover_url,status) values
  ('Maîtriser le croissant','maitriser-le-croissant','formation',25000,(select id from public.categories where slug='formations'),'Du tourage à la cuisson, les gestes pour un feuilletage régulier.','/photos/croissants.jpg','published'),
  ('Tartes de saison','tartes-de-saison','formation',18000,(select id from public.categories where slug='formations'),'Composez des tartes généreuses avec des fruits de saison.','/photos/tarte-fruits.jpg','published'),
  ('Pack feuilletage : cours + e-book','pack-feuilletage','formation',29900,(select id from public.categories where slug='formations'),'Formation vidéo et carnet des viennoiseries réunis.','/photos/viennoiseries.jpg','published'),
  ('Le carnet des viennoiseries','ebook-viennoiseries','ebook',8500,(select id from public.categories where slug='ebooks'),'12 recettes illustrées, pesées et guide de dépannage.','/photos/viennoiseries.jpg','published'),
  ('Tartes maison, de A à Z','ebook-tartes-maison','ebook',6500,(select id from public.categories where slug='ebooks'),'Pâtes, crèmes et associations de saison.','/photos/tarte-fruits.jpg','published'),
  ('Guide gratuit : les bases de la pâtisserie','guide-bases-patisserie','ebook',0,(select id from public.categories where slug='ebooks'),'Un PDF offert pour commencer : matériel, bases, températures et erreurs à éviter.','/photos/atelier-patissier.jpg','published'),
  ('Croissants pur beurre · lot de 6','croissants-pur-beurre','pastry',4500,(select id from public.categories where slug='patisserie'),'Feuilletés à la main dans l’atelier de Cotonou.','/photos/croissants.jpg','published'),
  ('Tarte aux fruits frais','tarte-fruits-frais','pastry',12000,(select id from public.categories where slug='patisserie'),'Pâte sablée, crème douce et fruits frais.','/photos/tarte-fruits.jpg','published'),
  ('Gâteau de fête sur mesure','gateau-signature-sur-mesure','pastry',25000,(select id from public.categories where slug='patisserie'),'Un gâteau imaginé pour votre date, votre thème et vos parts.','/photos/tarte-fruits.jpg','published')
on conflict(slug) do nothing;

insert into public.contents(title,slug,kind,category_id,body,cover_url,status) values
  ('Le secret d’un feuilletage bien croustillant','secret-feuilletage','article',(select id from public.categories where slug='techniques'),'Le secret d’un feuilletage réussi tient à la régularité des gestes, au repos de la pâte et à une température maîtrisée. Travaillez une détrempe froide et laissez-la reposer entre chaque tour.','/photos/viennoiseries.jpg','published'),
  ('Des fruits de saison, de belles tartes toute l’année','fruits-de-saison','article',(select id from public.categories where slug='conseils'),'Choisissez des fruits mûrs mais fermes, une pâte bien cuite et une crème légère pour faire évoluer vos tartes au fil des saisons.','/photos/tarte-fruits.jpg','published'),
  ('Une matinée dans notre atelier à Cotonou','matinee-atelier-cotonou','vlog',(select id from public.categories where slug='coulisses'),'Un aperçu des gestes du matin dans notre atelier de Cotonou.','/photos/atelier-patissier.jpg','published')
on conflict(slug) do nothing;

insert into public.course_sections(product_id,title,position)
select p.id,'Programme',1
from public.products p
where p.slug in ('maitriser-le-croissant','tartes-de-saison','pack-feuilletage')
on conflict(product_id,position) do nothing;

insert into public.lessons(product_id,section_id,title,position,video_provider,video_asset_id,is_preview)
select p.id, s.id, v.title, v.position, 'cloudflare', v.video_asset_id, v.is_preview
from (values
  ('maitriser-le-croissant','Préparer la détrempe',1,'demo-croissant-1',true),
  ('maitriser-le-croissant','Beurrer et réaliser les tours',2,'demo-croissant-2',false),
  ('maitriser-le-croissant','Repos et températures',3,'demo-croissant-3',false),
  ('maitriser-le-croissant','Façonnage et cuisson',4,'demo-croissant-4',false),
  ('tartes-de-saison','Choisir ses fruits',1,'demo-tarte-1',true),
  ('tartes-de-saison','Réussir la pâte sablée',2,'demo-tarte-2',false),
  ('tartes-de-saison','Préparer la crème',3,'demo-tarte-3',false),
  ('tartes-de-saison','Dresser et cuire',4,'demo-tarte-4',false),
  ('pack-feuilletage','Les bases du feuilletage',1,'demo-pack-1',true),
  ('pack-feuilletage','Les tours expliqués',2,'demo-pack-2',false),
  ('pack-feuilletage','Viennoiseries de saison',3,'demo-pack-3',false),
  ('pack-feuilletage','Le carnet de recettes',4,'demo-pack-4',false)
) as v(slug,title,position,video_asset_id,is_preview)
join public.products p on p.slug = v.slug
join public.course_sections s on s.product_id = p.id and s.position = 1
on conflict(product_id,position) do nothing;

insert into public.app_settings(key,value) values
  ('business', '{"business_name":"SAVORA","logo_url":"/savora-logo.jpg","whatsapp":"0141568990","contact_email":"","phone":"","address":"Cotonou, Bénin","hours":"","tiktok_url":"https://www.tiktok.com/@culinary_byeni","facebook_url":"","instagram_url":"","payment_methods":["mtn","moov","card"],"delivery_zones":[]}'::jsonb)
on conflict(key) do nothing;

