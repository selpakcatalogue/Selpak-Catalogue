-- 0007: "Buy now" — order one product straight away without touching the cart.
-- Same rules as place_order: prices, delivery charge and stock come from the database.

create function private.place_buy_now_order_impl(
  p_address_id bigint, p_payment_method public.payment_method, p_product_id bigint, p_quantity integer, p_note text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_settings public.store_settings;
  v_address public.addresses;
  v_product public.products;
  v_subtotal numeric(10, 2);
  v_shipping numeric(10, 2);
  v_order_id bigint;
begin
  if v_user is null then
    raise exception 'Please sign in to place an order.' using errcode = '28000';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 50 then
    raise exception 'Choose a quantity between 1 and 50.' using errcode = 'P0001';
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

  select * into v_product from public.products where id = p_product_id for update;
  if not found or not v_product.is_active then
    raise exception 'This product is no longer on sale.' using errcode = 'P0001';
  end if;
  if v_product.stock < p_quantity then
    raise exception 'Only % left of "%". Choose a smaller quantity.', v_product.stock, v_product.name using errcode = 'P0001';
  end if;

  v_subtotal := v_product.price * p_quantity;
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
  values (v_order_id, v_product.id, v_product.name, v_product.size_label,
    (select pi.path from public.product_images pi where pi.product_id = v_product.id order by pi.sort_order, pi.id limit 1),
    v_product.mrp, v_product.price, p_quantity, v_product.price * p_quantity);

  update public.products set stock = stock - p_quantity where id = v_product.id;

  insert into public.order_events (order_id, status, note, created_by)
  values (v_order_id, 'pending', 'Order placed', v_user);

  return v_order_id;
end $$;

create function public.place_buy_now_order(
  p_address_id bigint, p_payment_method public.payment_method, p_product_id bigint, p_quantity integer, p_note text default null)
returns bigint language sql security invoker set search_path = '' as $$
  select private.place_buy_now_order_impl(p_address_id, p_payment_method, p_product_id, p_quantity, p_note);
$$;

revoke all on function private.place_buy_now_order_impl(bigint, public.payment_method, bigint, integer, text) from public;
grant execute on function private.place_buy_now_order_impl(bigint, public.payment_method, bigint, integer, text) to authenticated;
revoke all on function public.place_buy_now_order(bigint, public.payment_method, bigint, integer, text) from public, anon;
grant execute on function public.place_buy_now_order(bigint, public.payment_method, bigint, integer, text) to authenticated;
