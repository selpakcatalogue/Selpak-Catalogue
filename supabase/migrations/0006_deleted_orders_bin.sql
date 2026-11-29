-- 0006: a bin for deleted orders.
-- "Delete" now only moves a cancelled order into the bin (deleted_at is set). From the bin an admin can
-- put it back, or remove it for good. Removing for good is only possible for orders that are in the bin,
-- and the app asks for the admin's password first.

alter table public.orders
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users (id) on delete set null;

create index orders_deleted_at_idx on public.orders (deleted_at) where deleted_at is not null;
create index orders_deleted_by_idx on public.orders (deleted_by);

-- Move one cancelled order (or, with no id, every cancelled order) into the bin. Returns how many moved.
create function private.trash_orders_impl(p_order_id bigint)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not (select private.has_role('admin')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  update public.orders
  set deleted_at = now(), deleted_by = (select auth.uid())
  where status = 'cancelled' and deleted_at is null and (p_order_id is null or id = p_order_id);
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Take an order back out of the bin.
create function private.restore_order_impl(p_order_id bigint)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not (select private.has_role('admin')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  update public.orders
  set deleted_at = null, deleted_by = null
  where id = p_order_id and deleted_at is not null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create function public.trash_orders(p_order_id bigint default null)
returns integer language sql security invoker set search_path = '' as $$
  select private.trash_orders_impl(p_order_id);
$$;

create function public.restore_order(p_order_id bigint)
returns integer language sql security invoker set search_path = '' as $$
  select private.restore_order_impl(p_order_id);
$$;

revoke all on function private.trash_orders_impl(bigint) from public;
revoke all on function private.restore_order_impl(bigint) from public;
grant execute on function private.trash_orders_impl(bigint) to authenticated;
grant execute on function private.restore_order_impl(bigint) to authenticated;
revoke all on function public.trash_orders(bigint) from public, anon;
revoke all on function public.restore_order(bigint) from public, anon;
grant execute on function public.trash_orders(bigint) to authenticated;
grant execute on function public.restore_order(bigint) to authenticated;

-- Only an order that is already in the bin can be removed for good.
alter policy "admin removes cancelled orders" on public.orders
  using (status = 'cancelled' and deleted_at is not null and (select private.has_role('admin')));

-- A customer no longer sees an order once it is in the bin. Staff still see everything.
alter policy "read own orders or staff" on public.orders
  using (((select auth.uid()) = user_id and deleted_at is null) or (select private.has_role('admin', 'staff')));
