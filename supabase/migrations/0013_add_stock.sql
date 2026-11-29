-- Phase 4: Inventory page. Adds received stock in one step, so two people adding at the same
-- moment never overwrite each other's count. Admin and staff only; every change is logged.
create function private.add_stock_impl(p_product_id bigint, p_amount integer)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_stock integer;
  v_name text;
begin
  if not (select private.has_role('admin', 'staff')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 1 or p_amount > 100000 then
    raise exception 'Enter how many arrived, from 1 to 100000.' using errcode = 'P0001';
  end if;
  update public.products
  set stock = stock + p_amount, updated_at = now()
  where id = p_product_id and deleted_at is null
  returning stock, name || coalesce(', ' || size_label, '') into v_stock, v_name;
  if v_stock is null then
    raise exception 'Product not found.' using errcode = 'P0001';
  end if;
  if v_stock > 100000 then
    raise exception 'Stock cannot go above 100000.' using errcode = 'P0001';
  end if;
  perform private.write_log('updated', 'product', p_product_id::text, 'Added ' || p_amount || ' to stock of ' || v_name || ', now ' || v_stock);
  return v_stock;
end $$;

create function public.add_stock(p_product_id bigint, p_amount integer)
returns integer language sql security invoker set search_path = '' as $$
  select private.add_stock_impl(p_product_id, p_amount);
$$;

revoke all on function private.add_stock_impl(bigint, integer) from public;
grant execute on function private.add_stock_impl(bigint, integer) to authenticated;
revoke all on function public.add_stock(bigint, integer) from public, anon;
grant execute on function public.add_stock(bigint, integer) to authenticated;
