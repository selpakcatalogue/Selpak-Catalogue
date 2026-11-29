-- 0005: an admin may remove a cancelled order (for example test orders made before launch).
-- Orders that were confirmed, shipped or delivered can never be removed, and staff cannot remove anything.
-- The order's items, history and payment records go with it (foreign keys cascade).

create policy "admin removes cancelled orders" on public.orders for delete to authenticated
  using (status = 'cancelled' and (select private.has_role('admin')));

grant delete on public.orders to authenticated;
