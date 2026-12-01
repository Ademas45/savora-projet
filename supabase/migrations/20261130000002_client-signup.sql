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
