-- Phase 3: product sizes (variants), coupons, and protection against placing the same order twice.

-- ---------- sizes: a product can be "another size of" a main product ----------
-- Every size stays its own product (own price, stock, photos), so cart, Buy now and orders work
-- unchanged. The store lists one card per group (the main product) and the product page offers
-- the other sizes.
alter table public.products
  add column variant_of bigint references public.products (id) on delete set null;

create index products_variant_of_idx on public.products (variant_of);

-- One level only, and every size sits in the main product's category.
create function private.check_product_variant()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_main public.products;
begin
  if new.variant_of is null then
    return new;
  end if;
  if new.variant_of = new.id then
    raise exception 'A product cannot be another size of itself.' using errcode = 'P0001';
  end if;
  select * into v_main from public.products where id = new.variant_of;
  if not found then
    raise exception 'That product was not found.' using errcode = 'P0001';
  end if;
  if v_main.variant_of is not null then
    raise exception 'Choose the main product, not one of its other sizes.' using errcode = 'P0001';
  end if;
  if v_main.deleted_at is not null then
    raise exception 'That product is in the Recycle Bin.' using errcode = 'P0001';
  end if;
  if new.id is not null and exists (select 1 from public.products where variant_of = new.id) then
    raise exception 'Other sizes are linked to this product, so it cannot become a size of another one.' using errcode = 'P0001';
  end if;
  new.category_id := v_main.category_id;
  return new;
end $$;

create trigger products_check_variant
  before insert or update of variant_of, category_id on public.products
  for each row execute function private.check_product_variant();

-- When a main product moves to another category, its sizes move with it.
-- When a main product is hidden or binned while some sizes are still on sale, the cheapest of
-- those becomes the main product, so the group never disappears from the store by accident.
create function private.after_product_change()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_next bigint;
begin
  if new.variant_of is not null then
    return null;
  end if;

  if new.category_id is distinct from old.category_id then
    update public.products set category_id = new.category_id
    where variant_of = new.id and category_id is distinct from new.category_id;
  end if;

  if (not new.is_active or new.deleted_at is not null)
     and (old.is_active and old.deleted_at is null) then
    select id into v_next from public.products
    where variant_of = new.id and is_active and deleted_at is null
    order by price, id limit 1;
    if v_next is not null then
      update public.products set variant_of = null where id = v_next;
      update public.products set variant_of = v_next where variant_of = new.id and id <> v_next;
      update public.products set variant_of = v_next where id = new.id;
    end if;
  end if;
  return null;
end $$;

create trigger products_after_change
  after update of is_active, deleted_at, category_id on public.products
  for each row execute function private.after_product_change();

revoke all on function private.check_product_variant() from public;
revoke all on function private.after_product_change() from public;

-- Group the sizes that were added as separate products (same name, brand and category).
-- The featured one, or else the cheapest, becomes the main product.
with ranked as (
  select id,
    first_value(id) over (
      partition by name, brand_id, category_id
      order by is_featured desc, price, id
    ) as main_id,
    count(*) over (partition by name, brand_id, category_id) as sizes
  from public.products
  where deleted_at is null
)
update public.products p
set variant_of = r.main_id
from ranked r
where p.id = r.id and r.sizes > 1 and r.id <> r.main_id;

-- ---------- coupons ----------
create type public.coupon_kind as enum ('percent', 'flat');

create table public.coupons (
  id bigint generated always as identity primary key,
  code text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  description text check (char_length(description) <= 120),
  kind public.coupon_kind not null,
  value numeric(10, 2) not null check (value > 0),
  min_order numeric(10, 2) not null default 0 check (min_order >= 0),
  max_discount numeric(10, 2) check (max_discount > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer check (usage_limit > 0),
  per_customer_limit integer not null default 1 check (per_customer_limit > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 90),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

alter table public.coupons enable row level security;

-- Codes are not public: shoppers check one code at a time through check_coupon().
create policy "staff read coupons" on public.coupons
  for select to authenticated using ((select private.has_role('admin', 'staff')));
create policy "admin adds coupons" on public.coupons
  for insert to authenticated with check ((select private.has_role('admin')));
create policy "admin edits coupons" on public.coupons
  for update to authenticated using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

grant select, insert, update on public.coupons to authenticated;

alter table public.orders
  add column discount numeric(10, 2) not null default 0 check (discount >= 0),
  add column coupon_id bigint references public.coupons (id) on delete set null,
  add column coupon_code text,
  add column client_token uuid;

create index orders_coupon_id_idx on public.orders (coupon_id);
-- The same checkout page can only ever create one order, even if it is sent twice.
create unique index orders_user_client_token_idx on public.orders (user_id, client_token) where client_token is not null;

-- Works out a coupon's discount for this customer and basket, or explains why it cannot be used.
create function private.coupon_discount(p_code text, p_subtotal numeric, p_user uuid)
returns table (coupon_id bigint, code text, description text, discount numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_coupon public.coupons;
  v_used integer;
  v_amount numeric(10, 2);
begin
  select * into v_coupon from public.coupons c where c.code = upper(trim(p_code)) for update;
  if not found or not v_coupon.is_active then
    raise exception 'This coupon code is not valid.' using errcode = 'P0001';
  end if;
  if v_coupon.starts_at is not null and v_coupon.starts_at > now() then
    raise exception 'This coupon is not active yet.' using errcode = 'P0001';
  end if;
  if v_coupon.ends_at is not null and v_coupon.ends_at < now() then
    raise exception 'This coupon has expired.' using errcode = 'P0001';
  end if;
  if v_coupon.usage_limit is not null then
    select count(*) into v_used from public.orders o
    where o.coupon_id = v_coupon.id and o.status <> 'cancelled' and o.deleted_at is null;
    if v_used >= v_coupon.usage_limit then
      raise exception 'This coupon has been fully used.' using errcode = 'P0001';
    end if;
  end if;
  select count(*) into v_used from public.orders o
  where o.coupon_id = v_coupon.id and o.user_id = p_user and o.status <> 'cancelled' and o.deleted_at is null;
  if v_used >= v_coupon.per_customer_limit then
    raise exception 'You have already used this coupon.' using errcode = 'P0001';
  end if;
  if p_subtotal < v_coupon.min_order then
    raise exception 'This coupon needs an order of at least ₹%.', replace(to_char(v_coupon.min_order, 'FM99999990.00'), '.00', '') using errcode = 'P0001';
  end if;

  v_amount := case
    when v_coupon.kind = 'percent' then round(p_subtotal * v_coupon.value / 100, 2)
    else v_coupon.value
  end;
  if v_coupon.max_discount is not null then
    v_amount := least(v_amount, v_coupon.max_discount);
  end if;
  v_amount := least(v_amount, p_subtotal);

  return query select v_coupon.id, v_coupon.code, v_coupon.description, v_amount;
end $$;

-- For the checkout page: shows the discount before the order is placed.
create function public.check_coupon(p_code text, p_subtotal numeric)
returns table (coupon_id bigint, code text, description text, discount numeric)
language sql security invoker set search_path = '' as $$
  select * from private.coupon_discount(p_code, p_subtotal, (select auth.uid()));
$$;

-- ---------- one function places every order (cart or Buy now) ----------
create function private.create_order_impl(
  p_address_id bigint,
  p_payment_method public.payment_method,
  p_note text,
  p_product_id bigint,
  p_quantity integer,
  p_coupon_code text,
  p_client_token uuid)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_buy_now boolean := p_product_id is not null;
  v_settings public.store_settings;
  v_address public.addresses;
  v_line record;
  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_shipping numeric(10, 2);
  v_coupon_id bigint;
  v_coupon_code text;
  v_order_id bigint;
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Please sign in to place an order.' using errcode = '28000';
  end if;

  -- Sent twice (double tap, slow network, back button): hand back the order already placed.
  if p_client_token is not null then
    select id into v_order_id from public.orders where user_id = v_user and client_token = p_client_token;
    if found then
      return v_order_id;
    end if;
  end if;

  if v_buy_now and (p_quantity is null or p_quantity < 1 or p_quantity > 50) then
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

  -- Lock the products in a fixed order so two shoppers cannot buy the same last item.
  for v_line in
    select p.id, p.name, p.price, p.stock, p.is_active, q.quantity
    from (
      select p_product_id as product_id, p_quantity as quantity where v_buy_now
      union all
      select ci.product_id, ci.quantity from public.cart_items ci where not v_buy_now and ci.user_id = v_user
    ) q
    join public.products p on p.id = q.product_id
    order by p.id
    for update of p
  loop
    v_count := v_count + 1;
    if not v_line.is_active then
      if v_buy_now then
        raise exception 'This product is no longer on sale.' using errcode = 'P0001';
      end if;
      raise exception '"%" is no longer on sale. Remove it from your cart.', v_line.name using errcode = 'P0001';
    end if;
    if v_line.stock < v_line.quantity then
      raise exception 'Only % left of "%". %', v_line.stock, v_line.name,
        case when v_buy_now then 'Choose a smaller quantity.' else 'Lower the quantity in your cart.' end using errcode = 'P0001';
    end if;
    v_subtotal := v_subtotal + v_line.price * v_line.quantity;
  end loop;

  if v_count = 0 then
    if v_buy_now then
      raise exception 'This product is no longer on sale.' using errcode = 'P0001';
    end if;
    raise exception 'Your cart is empty.' using errcode = 'P0001';
  end if;

  if nullif(trim(coalesce(p_coupon_code, '')), '') is not null then
    select c.coupon_id, c.code, c.discount into v_coupon_id, v_coupon_code, v_discount
    from private.coupon_discount(p_coupon_code, v_subtotal, v_user) c;
  end if;

  -- Free delivery is decided on what the customer pays for the products, after the coupon.
  v_shipping := case
    when v_settings.free_shipping_min > 0 and v_subtotal - v_discount >= v_settings.free_shipping_min then 0
    else v_settings.shipping_fee
  end;

  begin
    insert into public.orders (user_id, payment_method, subtotal, discount, shipping_fee, total,
      coupon_id, coupon_code, client_token,
      ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_state, ship_pincode, note)
    values (v_user, p_payment_method, v_subtotal, v_discount, v_shipping, v_subtotal - v_discount + v_shipping,
      v_coupon_id, v_coupon_code, p_client_token,
      v_address.full_name, v_address.phone, v_address.line1, v_address.line2, v_address.city,
      v_address.state, v_address.pincode, nullif(trim(left(coalesce(p_note, ''), 500)), ''))
    returning id into v_order_id;
  exception when unique_violation then
    -- The same checkout was sent twice at the same moment; the first one won.
    select id into v_order_id from public.orders where user_id = v_user and client_token = p_client_token;
    return v_order_id;
  end;

  update public.orders
  set order_number = 'HS' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || lpad(v_order_id::text, 5, '0')
  where id = v_order_id;

  insert into public.order_items (order_id, product_id, product_name, size_label, image_path, mrp, unit_price, quantity, line_total)
  select v_order_id, p.id, p.name, p.size_label,
    (select pi.path from public.product_images pi where pi.product_id = p.id order by pi.sort_order, pi.id limit 1),
    p.mrp, p.price, q.quantity, p.price * q.quantity
  from (
    select p_product_id as product_id, p_quantity as quantity where v_buy_now
    union all
    select ci.product_id, ci.quantity from public.cart_items ci where not v_buy_now and ci.user_id = v_user
  ) q
  join public.products p on p.id = q.product_id;

  update public.products p
  set stock = p.stock - q.quantity
  from (
    select p_product_id as product_id, p_quantity as quantity where v_buy_now
    union all
    select ci.product_id, ci.quantity from public.cart_items ci where not v_buy_now and ci.user_id = v_user
  ) q
  where q.product_id = p.id;

  insert into public.order_events (order_id, status, note, created_by)
  values (v_order_id, 'pending', case when v_coupon_code is null then 'Order placed' else 'Order placed with coupon ' || v_coupon_code end, v_user);

  -- A cart order's cart is emptied by the app right after this returns (src/lib/actions/checkout.ts).
  return v_order_id;
end $$;

create function public.create_order(
  p_address_id bigint,
  p_payment_method public.payment_method,
  p_note text default null,
  p_product_id bigint default null,
  p_quantity integer default null,
  p_coupon_code text default null,
  p_client_token uuid default null)
returns bigint language sql security invoker set search_path = '' as $$
  select private.create_order_impl(p_address_id, p_payment_method, p_note, p_product_id, p_quantity, p_coupon_code, p_client_token);
$$;

revoke all on function private.coupon_discount(text, numeric, uuid) from public;
revoke all on function private.create_order_impl(bigint, public.payment_method, text, bigint, integer, text, uuid) from public;
grant execute on function private.coupon_discount(text, numeric, uuid) to authenticated;
grant execute on function private.create_order_impl(bigint, public.payment_method, text, bigint, integer, text, uuid) to authenticated;
revoke all on function public.check_coupon(text, numeric) from public, anon;
revoke all on function public.create_order(bigint, public.payment_method, text, bigint, integer, text, uuid) from public, anon;
grant execute on function public.check_coupon(text, numeric) to authenticated;
grant execute on function public.create_order(bigint, public.payment_method, text, bigint, integer, text, uuid) to authenticated;
