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
-- Espace client : suivi des leÃ§ons terminÃ©es et progression par formation.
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

-- Lecture rÃ©servÃ©e au propriÃ©taire d'une formation (les leÃ§ons non-aperÃ§u ne sont pas lisibles par le client).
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
-- PrivilÃ¨ges PostgreSQL complÃ©mentaires : les politiques RLS ne suffisent pas,
-- la table doit aussi Ãªtre accessible au rÃ´le qui appelle l'API PostgREST.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.categories, public.products, public.lessons, public.contents, public.app_settings to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items, public.payments, public.user_entitlements, public.purchase_access, public.customers, public.lesson_progress to authenticated;

-- L'administration modifie le catalogue via le navigateur (RLS rÃ©servÃ© aux admins).
grant insert, update, delete on public.categories, public.products, public.lessons, public.contents, public.app_settings to authenticated;
-- Le client tient sa progression Ã  jour depuis l'espace client (RLS propriÃ©taire).
grant insert, update, delete on public.lesson_progress to authenticated;
grant update on public.profiles to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ===== supabase/migrations/20261130000002_client-signup.sql =====
-- Inscription client : profil, fiche client et commandes enregistrÃ©es avant activation du paiement.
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

-- CrÃ©e une commande Â« en attente Â» sans paiement : les prix sont relus cÃ´tÃ© base,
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
  if nullif(trim(coalesce(p_phone,'')),'') is null then raise exception 'tÃ©lÃ©phone requis'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 20 then raise exception 'panier invalide'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := nullif(v_item->>'quantity','')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'quantitÃ© invalide'; end if;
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
-- Deux niveaux dâ€™administration : admin (complet) et manager (sans paramÃ¨tres).
-- Le type enum historique est converti en texte pour rester compatible avec les projets dÃ©jÃ  initialisÃ©s.
alter table public.profiles alter column role type text using role::text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('customer','admin','manager'));

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','manager')) $$;
create or replace function public.is_full_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;

-- La lecture des profils est limitÃ©e au compte lui-mÃªme, sauf pour lâ€™admin principal.
drop policy if exists profile_read_self on public.profiles;
create policy profile_read_self on public.profiles for select to authenticated using(id=auth.uid() or public.is_full_admin());

-- Seul lâ€™admin principal peut modifier un rÃ´le.
drop policy if exists profile_admin_update on public.profiles;
create policy profile_admin_update on public.profiles for update to authenticated using(public.is_full_admin()) with check(public.is_full_admin());

-- Les paramÃ¨tres restent rÃ©servÃ©s Ã  lâ€™admin principal ; le manager peut gÃ©rer le reste.
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for all to authenticated using(public.is_full_admin()) with check(public.is_full_admin());

-- ===== supabase/migrations/20261130000004_reviews-video-orders.sql =====
-- Avis clients, vidÃ©os uploadÃ©es, gestion commandes admin.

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

-- VidÃ©os de formation uploadÃ©es directement (Supabase Storage) + aperÃ§u gratuit.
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

-- Commandes: admin peut valider/annuler; statut annulÃ© autorisÃ©.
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
-- Ebooks gratuits tÃ©lÃ©chargeables, accÃ¨s vidÃ©o complet sÃ©curisÃ©, prix 0 autorisÃ©.

alter table public.products drop constraint if exists products_price_xof_check;
alter table public.products add constraint products_price_xof_check check (price_xof >= 0);

-- Permettre tÃ©lÃ©chargement public des ebooks gratuits publiÃ©s via signed URL (fonction cÃ´tÃ© serveur utilisera service role),
-- et lecture des aperÃ§us vidÃ©o dÃ©jÃ  couverte par policy preview.

-- Admin peut lire toutes les commandes y compris cancelled (dÃ©jÃ  couvert par is_admin policies).

-- ===== supabase/seed.sql =====
-- DonnÃ©es de dÃ©part facultatives : catalogue public, journal et paramÃ¨tres.
-- Ã€ appliquer aprÃ¨s la migration : supabase db seed (CLI) ou SQL Editor.
insert into public.categories(name,kind,slug) values
  ('PÃ¢tisserie','product','patisserie'),
  ('Formations','product','formations'),
  ('E-books','product','ebooks'),
  ('Techniques','content','techniques'),
  ('Conseils','content','conseils'),
  ('Coulisses','content','coulisses')
on conflict(name,kind) do nothing;

insert into public.products(title,slug,product_type,price_xof,category_id,description,cover_url,status) values
  ('MaÃ®triser le croissant','maitriser-le-croissant','formation',25000,(select id from public.categories where slug='formations'),'Du tourage Ã  la cuisson, les gestes pour un feuilletage rÃ©gulier.','/photos/croissants.jpg','published'),
  ('Tartes de saison','tartes-de-saison','formation',18000,(select id from public.categories where slug='formations'),'Composez des tartes gÃ©nÃ©reuses avec des fruits de saison.','/photos/tarte-fruits.jpg','published'),
  ('Pack feuilletage : cours + e-book','pack-feuilletage','formation',29900,(select id from public.categories where slug='formations'),'Formation vidÃ©o et carnet des viennoiseries rÃ©unis.','/photos/viennoiseries.jpg','published'),
  ('Le carnet des viennoiseries','ebook-viennoiseries','ebook',8500,(select id from public.categories where slug='ebooks'),'12 recettes illustrÃ©es, pesÃ©es et guide de dÃ©pannage.','/photos/viennoiseries.jpg','published'),
  ('Tartes maison, de A Ã  Z','ebook-tartes-maison','ebook',6500,(select id from public.categories where slug='ebooks'),'PÃ¢tes, crÃ¨mes et associations de saison.','/photos/tarte-fruits.jpg','published'),
  ('Croissants pur beurre Â· lot de 6','croissants-pur-beurre','pastry',4500,(select id from public.categories where slug='patisserie'),'FeuilletÃ©s Ã  la main dans lâ€™atelier de Cotonou.','/photos/croissants.jpg','published'),
  ('Tarte aux fruits frais','tarte-fruits-frais','pastry',12000,(select id from public.categories where slug='patisserie'),'PÃ¢te sablÃ©e, crÃ¨me douce et fruits frais.','/photos/tarte-fruits.jpg','published'),
  ('GÃ¢teau de fÃªte sur mesure','gateau-signature-sur-mesure','pastry',25000,(select id from public.categories where slug='patisserie'),'Un gÃ¢teau imaginÃ© pour votre date, votre thÃ¨me et vos parts.','/photos/tarte-fruits.jpg','published')
on conflict(slug) do nothing;

insert into public.contents(title,slug,kind,category_id,body,cover_url,status) values
  ('Le secret dâ€™un feuilletage bien croustillant','secret-feuilletage','article',(select id from public.categories where slug='techniques'),'Le secret dâ€™un feuilletage rÃ©ussi tient Ã  la rÃ©gularitÃ© des gestes, au repos de la pÃ¢te et Ã  une tempÃ©rature maÃ®trisÃ©e. Travaillez une dÃ©trempe froide et laissez-la reposer entre chaque tour.','/photos/viennoiseries.jpg','published'),
  ('Des fruits de saison, de belles tartes toute lâ€™annÃ©e','fruits-de-saison','article',(select id from public.categories where slug='conseils'),'Choisissez des fruits mÃ»rs mais fermes, une pÃ¢te bien cuite et une crÃ¨me lÃ©gÃ¨re pour faire Ã©voluer vos tartes au fil des saisons.','/photos/tarte-fruits.jpg','published'),
  ('Une matinÃ©e dans notre atelier Ã  Cotonou','matinee-atelier-cotonou','vlog',(select id from public.categories where slug='coulisses'),'Un aperÃ§u des gestes du matin dans notre atelier de Cotonou.','/photos/atelier-patissier.jpg','published')
on conflict(slug) do nothing;

insert into public.lessons(product_id,title,position,video_provider,video_asset_id,is_preview) values
  ((select id from public.products where slug='maitriser-le-croissant'),'PrÃ©parer la dÃ©trempe',1,'cloudflare','demo-croissant-1',true),
  ((select id from public.products where slug='maitriser-le-croissant'),'Beurrer et rÃ©aliser les tours',2,'cloudflare','demo-croissant-2',false),
  ((select id from public.products where slug='maitriser-le-croissant'),'Repos et tempÃ©ratures',3,'cloudflare','demo-croissant-3',false),
  ((select id from public.products where slug='maitriser-le-croissant'),'FaÃ§onnage et cuisson',4,'cloudflare','demo-croissant-4',false),
  ((select id from public.products where slug='tartes-de-saison'),'Choisir ses fruits',1,'cloudflare','demo-tarte-1',true),
  ((select id from public.products where slug='tartes-de-saison'),'RÃ©ussir la pÃ¢te sablÃ©e',2,'cloudflare','demo-tarte-2',false),
  ((select id from public.products where slug='tartes-de-saison'),'PrÃ©parer la crÃ¨me',3,'cloudflare','demo-tarte-3',false),
  ((select id from public.products where slug='tartes-de-saison'),'Dresser et cuire',4,'cloudflare','demo-tarte-4',false),
  ((select id from public.products where slug='pack-feuilletage'),'Les bases du feuilletage',1,'cloudflare','demo-pack-1',true),
  ((select id from public.products where slug='pack-feuilletage'),'Les tours expliquÃ©s',2,'cloudflare','demo-pack-2',false),
  ((select id from public.products where slug='pack-feuilletage'),'Viennoiseries de saison',3,'cloudflare','demo-pack-3',false),
  ((select id from public.products where slug='pack-feuilletage'),'Le carnet de recettes',4,'cloudflare','demo-pack-4',false)
on conflict(product_id,position) do nothing;

insert into public.app_settings(key,value) values
  ('business', '{"business_name":"SAVORA","logo_url":"/savora-logo.jpg","whatsapp":"0141568990","contact_email":"","payment_methods":["mtn","moov","card"],"delivery_zones":[]}'::jsonb)
on conflict(key) do nothing;
