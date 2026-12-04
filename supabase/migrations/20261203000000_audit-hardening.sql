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
