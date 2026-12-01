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
