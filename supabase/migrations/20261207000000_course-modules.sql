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
