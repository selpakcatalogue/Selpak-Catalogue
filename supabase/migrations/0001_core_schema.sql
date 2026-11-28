-- 0001: core schema — catalogue, people, cart, wishlist, orders, settings, RLS.
-- Rules followed: RLS on every table, explicit grants (Data API is opt-in),
-- privileged helpers live in the non-exposed `private` schema.

create schema if not exists private;
create extension if not exists pg_trgm with schema extensions;

-- ---------- types ----------
create type public.app_role as enum ('admin', 'staff');
create type public.order_status as enum ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled');
create type public.payment_method as enum ('cod', 'online');
create type public.payment_status as enum ('unpaid', 'paid', 'failed', 'refunded');

-- ---------- helpers ----------
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now()
);

-- True when the signed-in user holds one of the given roles. Used by RLS policies.
create function private.has_role(variadic roles public.app_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = any (roles)
  );
$$;

-- Copy each new auth user into profiles.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- catalogue ----------
create table public.categories (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brands (
  id bigint generated always as identity primary key,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id bigint generated always as identity primary key,
  category_id bigint not null references public.categories (id) on delete restrict,
  brand_id bigint references public.brands (id) on delete set null,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  size_label text,
  sku text unique,
  barcode text,
  mrp numeric(10, 2) not null check (mrp > 0),
  price numeric(10, 2) not null check (price > 0),
  stock integer not null default 0 check (stock >= 0),
  badge text,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint price_not_above_mrp check (price <= mrp)
);
create index products_category_idx on public.products (category_id);
create index products_brand_idx on public.products (brand_id);
create index products_active_created_idx on public.products (created_at desc) where is_active;
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);

create table public.product_images (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  path text not null,
  alt text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- Named product groups the admin can show on the home page ("Popular", "New"...).
create table public.collections (
  id bigint generated always as identity primary key,
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  show_on_home boolean not null default true,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.collection_products (
  collection_id bigint not null references public.collections (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, product_id)
);
create index collection_products_product_idx on public.collection_products (product_id);

-- One row of store-wide settings (name, hero, delivery rules).
create table public.store_settings (
  id boolean primary key default true check (id),
  store_name text not null default 'Household Store',
  tagline text,
  hero_title text,
  hero_subtitle text,
  hero_image_path text,
  support_phone text,
  support_email text,
  shipping_fee numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  free_shipping_min numeric(10, 2) not null default 0 check (free_shipping_min >= 0),
  cod_enabled boolean not null default true,
  online_payment_enabled boolean not null default true,
  payment_test_mode boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- customer data ----------
create table public.addresses (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);

create table public.cart_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 50),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index cart_items_product_idx on public.cart_items (product_id);

create table public.wishlist_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlist_items_product_idx on public.wishlist_items (product_id);

-- ---------- orders ----------
create table public.orders (
  id bigint generated always as identity primary key,
  order_number text unique,
  user_id uuid not null references auth.users (id) on delete restrict,
  status public.order_status not null default 'pending',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'unpaid',
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  shipping_fee numeric(10, 2) not null default 0 check (shipping_fee >= 0),
  total numeric(10, 2) not null check (total >= 0),
  ship_name text not null,
  ship_phone text not null,
  ship_line1 text not null,
  ship_line2 text,
  ship_city text not null,
  ship_state text not null,
  ship_pincode text not null,
  -- room for the shipping API that comes later
  courier text,
  tracking_number text,
  tracking_url text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  product_name text not null,
  size_label text,
  image_path text,
  mrp numeric(10, 2) not null,
  unit_price numeric(10, 2) not null,
  quantity integer not null check (quantity > 0),
  line_total numeric(10, 2) not null
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);
create index order_events_created_by_idx on public.order_events (created_by);

-- Room for the payment gateway that comes later; test payments are recorded here too.
create table public.payments (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  provider text not null,
  provider_ref text,
  amount numeric(10, 2) not null check (amount >= 0),
  status public.payment_status not null,
  created_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- ---------- updated_at triggers ----------
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.categories for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.products for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.store_settings for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.cart_items for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.orders for each row execute function private.set_updated_at();

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.collections enable row level security;
alter table public.collection_products enable row level security;
alter table public.store_settings enable row level security;
alter table public.addresses enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.payments enable row level security;

-- helper access for policies (schema is not exposed through the Data API)
grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.has_role(public.app_role[]) to anon, authenticated;

-- profiles: own row; staff can read everyone (customer list)
create policy "read own profile or staff" on public.profiles for select to authenticated
  using ((select auth.uid()) = id or (select private.has_role('admin', 'staff')));
create policy "update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- user_roles: users see their own role; only admins manage roles
create policy "read own role or admin" on public.user_roles for select to authenticated
  using ((select auth.uid()) = user_id or (select private.has_role('admin')));
create policy "admin adds roles" on public.user_roles for insert to authenticated
  with check ((select private.has_role('admin')));
create policy "admin changes roles" on public.user_roles for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));
create policy "admin removes roles" on public.user_roles for delete to authenticated
  using ((select private.has_role('admin')));

-- catalogue: everyone reads what is on sale; staff read and write everything
create policy "read active categories" on public.categories for select to anon, authenticated
  using (is_active or (select private.has_role('admin', 'staff')));
create policy "staff add categories" on public.categories for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change categories" on public.categories for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove categories" on public.categories for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

create policy "read active brands" on public.brands for select to anon, authenticated
  using (is_active or (select private.has_role('admin', 'staff')));
create policy "staff add brands" on public.brands for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change brands" on public.brands for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove brands" on public.brands for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

create policy "read active products" on public.products for select to anon, authenticated
  using (is_active or (select private.has_role('admin', 'staff')));
create policy "staff add products" on public.products for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change products" on public.products for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove products" on public.products for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

create policy "read product images" on public.product_images for select to anon, authenticated
  using (true);
create policy "staff add product images" on public.product_images for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change product images" on public.product_images for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove product images" on public.product_images for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

create policy "read active collections" on public.collections for select to anon, authenticated
  using (is_active or (select private.has_role('admin', 'staff')));
create policy "staff add collections" on public.collections for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change collections" on public.collections for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove collections" on public.collections for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

create policy "read collection products" on public.collection_products for select to anon, authenticated
  using (true);
create policy "staff add collection products" on public.collection_products for insert to authenticated
  with check ((select private.has_role('admin', 'staff')));
create policy "staff change collection products" on public.collection_products for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove collection products" on public.collection_products for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

-- settings: everyone reads; only admins change
create policy "read settings" on public.store_settings for select to anon, authenticated
  using (true);
create policy "admin changes settings" on public.store_settings for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

-- addresses, cart, wishlist: strictly the owner's
create policy "own addresses read" on public.addresses for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own addresses add" on public.addresses for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own addresses change" on public.addresses for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own addresses remove" on public.addresses for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "own cart read" on public.cart_items for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own cart add" on public.cart_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own cart change" on public.cart_items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own cart remove" on public.cart_items for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "own wishlist read" on public.wishlist_items for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own wishlist add" on public.wishlist_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own wishlist remove" on public.wishlist_items for delete to authenticated
  using ((select auth.uid()) = user_id);

-- orders: owner and staff can read. Nobody writes directly; database functions do it.
create policy "read own orders or staff" on public.orders for select to authenticated
  using ((select auth.uid()) = user_id or (select private.has_role('admin', 'staff')));
create policy "read own order items or staff" on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or (select private.has_role('admin', 'staff')))
  ));
create policy "read own order events or staff" on public.order_events for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or (select private.has_role('admin', 'staff')))
  ));
create policy "read own payments or staff" on public.payments for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or (select private.has_role('admin', 'staff')))
  ));

-- ---------- grants (least privilege; RLS narrows them further) ----------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.categories, public.brands, public.products, public.product_images,
  public.collections, public.collection_products, public.store_settings to anon, authenticated;

grant insert, update, delete on public.categories, public.brands, public.products,
  public.product_images, public.collections, public.collection_products to authenticated;
grant update on public.store_settings to authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert, update, delete on public.addresses, public.cart_items to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;
grant select on public.orders, public.order_items, public.order_events, public.payments to authenticated;

insert into public.store_settings (id) values (true);
