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
