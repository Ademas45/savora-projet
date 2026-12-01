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
