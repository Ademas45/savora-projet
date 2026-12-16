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
