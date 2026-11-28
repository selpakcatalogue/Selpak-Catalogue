-- 0003: order logic lives in the database so prices and stock can never be faked from the browser.
-- Pattern: the real work is in `private` (security definer, not reachable through the Data API);
-- thin `public` wrappers (security invoker) are what the app calls.

-- ---------- place an order from the signed-in user's cart ----------
create function private.place_order_impl(p_address_id bigint, p_payment_method public.payment_method, p_note text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_settings public.store_settings;
  v_address public.addresses;
  v_line record;
  v_subtotal numeric(10, 2) := 0;
  v_shipping numeric(10, 2);
  v_order_id bigint;
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Please sign in to place an order.' using errcode = '28000';
  end if;

  select * into v_settings from public.store_settings where id;
  if p_payment_method = 'cod' and not v_settings.cod_enabled then
    raise exception 'Cash on delivery is not available right now.' using errcode = 'P0001';
  end if;
  if p_payment_method = 'online' and not v_settings.online_payment_enabled then
    raise exception 'Online payment is not available right now.' using errcode = 'P0001';
  end if;

  select * into v_address from public.addresses where id = p_address_id and user_id = v_user;
  if not found then
    raise exception 'Choose a delivery address.' using errcode = 'P0001';
  end if;

  -- Lock the products in a fixed order so two shoppers cannot buy the same last item.
  for v_line in
    select p.id, p.name, p.price, p.stock, p.is_active, ci.quantity
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.user_id = v_user
    order by p.id
    for update of p
  loop
    v_count := v_count + 1;
    if not v_line.is_active then
      raise exception '"%" is no longer on sale. Remove it from your cart.', v_line.name using errcode = 'P0001';
    end if;
    if v_line.stock < v_line.quantity then
      raise exception 'Only % left of "%". Lower the quantity in your cart.', v_line.stock, v_line.name using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_line.price * v_line.quantity;
  end loop;

  if v_count = 0 then
    raise exception 'Your cart is empty.' using errcode = 'P0001';
  end if;

  v_shipping := case
    when v_settings.free_shipping_min > 0 and v_subtotal >= v_settings.free_shipping_min then 0
    else v_settings.shipping_fee
  end;

  insert into public.orders (user_id, payment_method, subtotal, shipping_fee, total,
    ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_state, ship_pincode, note)
  values (v_user, p_payment_method, v_subtotal, v_shipping, v_subtotal + v_shipping,
    v_address.full_name, v_address.phone, v_address.line1, v_address.line2, v_address.city,
    v_address.state, v_address.pincode, nullif(trim(left(coalesce(p_note, ''), 500)), ''))
  returning id into v_order_id;

  update public.orders
  set order_number = 'HS' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || lpad(v_order_id::text, 5, '0')
  where id = v_order_id;

  insert into public.order_items (order_id, product_id, product_name, size_label, image_path, mrp, unit_price, quantity, line_total)
  select v_order_id, p.id, p.name, p.size_label,
    (select pi.path from public.product_images pi where pi.product_id = p.id order by pi.sort_order, pi.id limit 1),
    p.mrp, p.price, ci.quantity, p.price * ci.quantity
  from public.cart_items ci
  join public.products p on p.id = ci.product_id
  where ci.user_id = v_user;

  update public.products p
  set stock = p.stock - ci.quantity
  from public.cart_items ci
  where ci.user_id = v_user and ci.product_id = p.id;

  insert into public.order_events (order_id, status, note, created_by)
  values (v_order_id, 'pending', 'Order placed', v_user);

  -- The cart is emptied by the app right after this returns (src/lib/actions/checkout.ts).
  return v_order_id;
end $$;

-- ---------- change an order's status ----------
-- Staff can move an open order to any status. A customer can only cancel their own order before it is packed.
create function private.set_order_status_impl(p_order_id bigint, p_status public.order_status, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_is_staff boolean := (select private.has_role('admin', 'staff'));
  v_order public.orders;
begin
  if v_user is null then
    raise exception 'Please sign in.' using errcode = '28000';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found or (not v_is_staff and v_order.user_id <> v_user) then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;
  if v_order.status in ('cancelled', 'delivered') then
    raise exception 'This order is already %.', v_order.status using errcode = 'P0001';
  end if;
  if v_order.status = p_status then
    return;
  end if;
  if not v_is_staff and not (p_status = 'cancelled' and v_order.status in ('pending', 'confirmed')) then
    raise exception 'This order can no longer be changed. Contact support for help.' using errcode = 'P0001';
  end if;

  if p_status = 'cancelled' then
    update public.products p
    set stock = p.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id and oi.product_id = p.id;
  end if;

  update public.orders
  set status = p_status,
      payment_status = case
        when p_status = 'cancelled' and payment_status = 'paid' then 'refunded'::public.payment_status
        when p_status = 'delivered' and payment_method = 'cod' then 'paid'::public.payment_status
        else payment_status
      end
  where id = p_order_id;

  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, p_status, nullif(trim(left(coalesce(p_note, ''), 500)), ''), v_user);
end $$;

-- ---------- courier details (room for the shipping API later) ----------
create function private.set_order_tracking_impl(p_order_id bigint, p_courier text, p_tracking_number text, p_tracking_url text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.has_role('admin', 'staff')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  if p_tracking_url is not null and trim(p_tracking_url) <> '' and p_tracking_url !~* '^https://' then
    raise exception 'Tracking link must start with https://' using errcode = 'P0001';
  end if;
  update public.orders
  set courier = nullif(trim(left(coalesce(p_courier, ''), 80)), ''),
      tracking_number = nullif(trim(left(coalesce(p_tracking_number, ''), 80)), ''),
      tracking_url = nullif(trim(left(coalesce(p_tracking_url, ''), 300)), '')
  where id = p_order_id;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;
end $$;

-- ---------- test payment (stands in for the real gateway until it is connected) ----------
create function private.pay_order_test_impl(p_order_id bigint, p_success boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_order public.orders;
begin
  if v_user is null then
    raise exception 'Please sign in.' using errcode = '28000';
  end if;
  if not (select payment_test_mode from public.store_settings where id) then
    raise exception 'Test payments are switched off.' using errcode = 'P0001';
  end if;

  select * into v_order from public.orders where id = p_order_id and user_id = v_user for update;
  if not found then
    raise exception 'Order not found.' using errcode = 'P0001';
  end if;
  if v_order.payment_method <> 'online' or v_order.status = 'cancelled' or v_order.payment_status not in ('unpaid', 'failed') then
    raise exception 'This order cannot be paid for.' using errcode = 'P0001';
  end if;

  insert into public.payments (order_id, provider, provider_ref, amount, status)
  values (p_order_id, 'test', 'test_' || replace(gen_random_uuid()::text, '-', ''), v_order.total,
    case when p_success then 'paid' else 'failed' end::public.payment_status);

  if p_success then
    update public.orders set payment_status = 'paid', status = 'confirmed' where id = p_order_id;
    insert into public.order_events (order_id, status, note, created_by)
    values (p_order_id, 'confirmed', 'Payment received (test)', v_user);
  else
    update public.orders set payment_status = 'failed' where id = p_order_id;
  end if;
end $$;

-- ---------- public wrappers the app calls ----------
create function public.place_order(p_address_id bigint, p_payment_method public.payment_method, p_note text default null)
returns bigint language sql security invoker set search_path = '' as $$
  select private.place_order_impl(p_address_id, p_payment_method, p_note);
$$;

create function public.set_order_status(p_order_id bigint, p_status public.order_status, p_note text default null)
returns void language sql security invoker set search_path = '' as $$
  select private.set_order_status_impl(p_order_id, p_status, p_note);
$$;

create function public.set_order_tracking(p_order_id bigint, p_courier text, p_tracking_number text, p_tracking_url text)
returns void language sql security invoker set search_path = '' as $$
  select private.set_order_tracking_impl(p_order_id, p_courier, p_tracking_number, p_tracking_url);
$$;

create function public.pay_order_test(p_order_id bigint, p_success boolean)
returns void language sql security invoker set search_path = '' as $$
  select private.pay_order_test_impl(p_order_id, p_success);
$$;

-- The app needs to know the caller's role to show or hide the admin panel.
create function public.my_role()
returns public.app_role language sql stable security invoker set search_path = '' as $$
  select role from public.user_roles where user_id = (select auth.uid());
$$;

revoke all on function private.place_order_impl(bigint, public.payment_method, text) from public;
revoke all on function private.set_order_status_impl(bigint, public.order_status, text) from public;
revoke all on function private.set_order_tracking_impl(bigint, text, text, text) from public;
revoke all on function private.pay_order_test_impl(bigint, boolean) from public;
grant execute on function private.place_order_impl(bigint, public.payment_method, text) to authenticated;
grant execute on function private.set_order_status_impl(bigint, public.order_status, text) to authenticated;
grant execute on function private.set_order_tracking_impl(bigint, text, text, text) to authenticated;
grant execute on function private.pay_order_test_impl(bigint, boolean) to authenticated;

revoke all on function public.place_order(bigint, public.payment_method, text) from public, anon;
revoke all on function public.set_order_status(bigint, public.order_status, text) from public, anon;
revoke all on function public.set_order_tracking(bigint, text, text, text) from public, anon;
revoke all on function public.pay_order_test(bigint, boolean) from public, anon;
revoke all on function public.my_role() from public, anon;
grant execute on function public.place_order(bigint, public.payment_method, text) to authenticated;
grant execute on function public.set_order_status(bigint, public.order_status, text) to authenticated;
grant execute on function public.set_order_tracking(bigint, text, text, text) to authenticated;
grant execute on function public.pay_order_test(bigint, boolean) to authenticated;
grant execute on function public.my_role() to authenticated;

-- ---------- product photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 3145728, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- The bucket is public for viewing through its public URL. Only staff may list, upload, replace or delete.
create policy "staff read product images" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select private.has_role('admin', 'staff')));
create policy "staff upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.has_role('admin', 'staff')));
create policy "staff replace product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.has_role('admin', 'staff')))
  with check (bucket_id = 'product-images' and (select private.has_role('admin', 'staff')));
create policy "staff delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.has_role('admin', 'staff')));
