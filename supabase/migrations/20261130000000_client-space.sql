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
