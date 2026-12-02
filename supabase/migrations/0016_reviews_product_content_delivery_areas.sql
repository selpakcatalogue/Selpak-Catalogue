-- Phase 7: richer product pages, ratings and reviews, and a PIN code delivery check.
--
--   1. Products get key points, a details list and "how to use" text, plus their rating figures.
--   2. Customers who received a product can rate and review it. Reviews show at once; staff can
--      hide or remove one. All sizes of a product share the same reviews (kept on the main product).
--   3. The store says where it delivers and in how many days; an order to a PIN code outside
--      that area is refused.
--
-- To undo: drop the triggers products_keep_rating, products_move_reviews, orders_check_pincode;
-- drop the functions added here; drop table public.product_reviews, public.delivery_areas; then
-- drop the new columns on public.products and public.store_settings.

-- ---------- 1. product content and rating figures ----------
alter table public.products
  add column highlights text check (char_length(highlights) <= 800),      -- one key point per line
  add column specs text check (char_length(specs) <= 1500),               -- one "Label: Value" per line
  add column how_to_use text check (char_length(how_to_use) <= 1000),
  add column rating_avg numeric(2, 1) check (rating_avg between 1 and 5), -- null until the first review
  add column rating_count integer not null default 0 check (rating_count >= 0);

-- The store is called Selpak.
alter table public.store_settings alter column store_name set default 'Selpak';

-- ---------- 2. reviews ----------
create table public.product_reviews (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade, -- always the main product of its sizes
  user_id uuid not null references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text check (char_length(body) <= 1000),
  author_name text not null check (char_length(author_name) between 1 and 60),  -- the name shown to shoppers
  is_hidden boolean not null default false,                                     -- set by staff
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index product_reviews_user_idx on public.product_reviews (user_id);
create index product_reviews_visible_idx on public.product_reviews (product_id, created_at desc) where not is_hidden;

create trigger set_updated_at before update on public.product_reviews
  for each row execute function private.set_updated_at();

alter table public.product_reviews enable row level security;

-- Shoppers read reviews through get_product_reviews(), which leaves out who wrote them.
-- A customer writes through submit_review(), so the "bought it" rule cannot be skipped.
create policy "read own reviews or staff" on public.product_reviews
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin', 'staff')));
create policy "staff hide reviews" on public.product_reviews
  for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove reviews" on public.product_reviews
  for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

revoke all on public.product_reviews from anon, authenticated;
grant select, delete on public.product_reviews to authenticated;
grant update (is_hidden) on public.product_reviews to authenticated;

-- Counts a product's visible reviews again and stores the figures on the product.
-- The product row is locked first, so two reviews arriving together cannot lose a count.
create function private.refresh_product_rating(p_product_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
  v_avg numeric(2, 1);
begin
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    return;
  end if;
  select count(*), round(avg(rating), 1) into v_count, v_avg
  from public.product_reviews
  where product_id = p_product_id and not is_hidden;
  update public.products
  set rating_count = v_count, rating_avg = v_avg
  where id = p_product_id and (rating_count, rating_avg) is distinct from (v_count, v_avg);
end $$;

create function private.after_review_change()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    perform private.refresh_product_rating(old.product_id);
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.product_id is distinct from old.product_id) then
    perform private.refresh_product_rating(new.product_id);
  end if;
  return null;
end $$;

create trigger product_reviews_after_change
  after insert or delete or update of rating, is_hidden, product_id on public.product_reviews
  for each row execute function private.after_review_change();

-- Only the review trigger may change the rating figures; a product save cannot set them.
create function private.keep_product_rating()
returns trigger
language plpgsql set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.rating_avg := null;
    new.rating_count := 0;
  else
    new.rating_avg := old.rating_avg;
    new.rating_count := old.rating_count;
  end if;
  return new;
end $$;

create trigger products_keep_rating
  before insert or update of rating_avg, rating_count on public.products
  for each row execute function private.keep_product_rating();

-- When a product becomes "another size of" a main product, its reviews move to that main product.
-- Someone who reviewed both keeps the review already on the main product.
create function private.move_reviews_to_main()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.variant_of is null or new.variant_of is not distinct from old.variant_of then
    return null;
  end if;
  delete from public.product_reviews r
  where r.product_id = new.id
    and exists (select 1 from public.product_reviews k where k.product_id = new.variant_of and k.user_id = r.user_id);
  update public.product_reviews set product_id = new.variant_of where product_id = new.id;
  return null;
end $$;

create trigger products_move_reviews
  after update of variant_of on public.products
  for each row execute function private.move_reviews_to_main();

-- "Asha Verma" is shown as "Asha V."
create function private.review_name(p_full_name text)
returns text
language sql immutable set search_path = '' as $$
  select case
    when n.clean = '' then null
    else left(split_part(n.clean, ' ', 1), 40)
      || coalesce(' ' || upper(left(nullif(split_part(n.clean, ' ', 2), ''), 1)) || '.', '')
  end
  from (select regexp_replace(trim(coalesce(p_full_name, '')), '\s+', ' ', 'g') as clean) n;
$$;

-- Has this customer received the product (any of its sizes)?
create function private.has_received(p_user uuid, p_main_id bigint)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    join public.products p on p.id = oi.product_id
    where o.user_id = p_user
      and o.status = 'delivered'
      and o.deleted_at is null
      and coalesce(p.variant_of, p.id) = p_main_id);
$$;

-- Writes or changes the caller's review. Returns the id of the main product it was saved on.
create function private.submit_review_impl(p_product_id bigint, p_rating integer, p_body text)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_main bigint;
  v_body text := nullif(trim(coalesce(p_body, '')), '');
  v_name text;
begin
  if v_user is null then
    raise exception 'Please sign in to write a review.' using errcode = '28000';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating from 1 to 5 stars.' using errcode = 'P0001';
  end if;
  if char_length(v_body) > 1000 then
    raise exception 'Keep the review under 1000 characters.' using errcode = 'P0001';
  end if;

  select coalesce(p.variant_of, p.id) into v_main
  from public.products p
  where p.id = p_product_id and p.is_active and p.deleted_at is null;
  if v_main is null then
    raise exception 'This product was not found.' using errcode = 'P0001';
  end if;
  if not private.has_received(v_user, v_main) then
    raise exception 'You can review this product after your order is delivered.' using errcode = 'P0001';
  end if;

  select private.review_name(pr.full_name) into v_name from public.profiles pr where pr.id = v_user;

  -- A review that staff have hidden stays hidden when its writer changes it.
  insert into public.product_reviews (product_id, user_id, rating, body, author_name)
  values (v_main, v_user, p_rating, v_body, coalesce(v_name, 'Customer'))
  on conflict (product_id, user_id) do update
    set rating = excluded.rating, body = excluded.body, author_name = excluded.author_name;
  return v_main;
end $$;

-- Removes the caller's own review. Returns the main product's id, or null when there was none.
create function private.delete_my_review_impl(p_product_id bigint)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_main bigint;
begin
  if v_user is null then
    return null;
  end if;
  select coalesce(p.variant_of, p.id) into v_main from public.products p where p.id = p_product_id;
  delete from public.product_reviews where product_id = v_main and user_id = v_user;
  if not found then
    return null;
  end if;
  return v_main;
end $$;

-- For the review form: may the caller review this product, and what did they write before?
create function private.my_review_state_impl(p_product_id bigint)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_main bigint;
  v_review public.product_reviews;
begin
  if v_user is null then
    return jsonb_build_object('can_review', false, 'reason', 'signed_out');
  end if;
  select coalesce(p.variant_of, p.id) into v_main
  from public.products p
  where p.id = p_product_id and p.is_active and p.deleted_at is null;
  if v_main is null then
    return jsonb_build_object('can_review', false, 'reason', 'not_found');
  end if;
  if not private.has_received(v_user, v_main) then
    return jsonb_build_object('can_review', false, 'reason', 'not_bought');
  end if;
  select * into v_review from public.product_reviews where product_id = v_main and user_id = v_user;
  return jsonb_build_object(
    'can_review', true,
    'reason', null,
    'rating', v_review.rating,
    'body', v_review.body,
    'is_hidden', coalesce(v_review.is_hidden, false));
end $$;

-- What shoppers see: the figures, how many reviews gave each number of stars, and the newest reviews.
create function private.get_product_reviews_impl(p_product_id bigint, p_limit integer)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with main as (
    select coalesce(p.variant_of, p.id) as id from public.products p where p.id = p_product_id
  ),
  visible as (
    select r.id, r.rating, r.body, r.author_name, r.created_at
    from public.product_reviews r
    join main m on m.id = r.product_id
    where not r.is_hidden
  )
  select jsonb_build_object(
    'count', (select count(*) from visible),
    'average', (select round(avg(rating), 1) from visible),
    'stars', (select jsonb_build_object(
      '5', count(*) filter (where rating = 5),
      '4', count(*) filter (where rating = 4),
      '3', count(*) filter (where rating = 3),
      '2', count(*) filter (where rating = 2),
      '1', count(*) filter (where rating = 1)) from visible),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'rating', t.rating, 'body', t.body, 'author_name', t.author_name, 'created_at', t.created_at)
        order by t.created_at desc, t.id desc)
      from (
        select * from visible order by created_at desc, id desc
        limit least(greatest(coalesce(p_limit, 50), 1), 100)
      ) t), '[]'::jsonb));
$$;

-- What the site calls.
create function public.submit_review(p_product_id bigint, p_rating integer, p_body text default null)
returns bigint
language sql security invoker set search_path = '' as $$
  select private.submit_review_impl(p_product_id, p_rating, p_body);
$$;

create function public.delete_my_review(p_product_id bigint)
returns bigint
language sql security invoker set search_path = '' as $$
  select private.delete_my_review_impl(p_product_id);
$$;

create function public.my_review_state(p_product_id bigint)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.my_review_state_impl(p_product_id);
$$;

create function public.get_product_reviews(p_product_id bigint, p_limit integer default 50)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.get_product_reviews_impl(p_product_id, p_limit);
$$;

revoke all on function private.refresh_product_rating(bigint) from public;
revoke all on function private.after_review_change() from public;
revoke all on function private.keep_product_rating() from public;
revoke all on function private.move_reviews_to_main() from public;
revoke all on function private.review_name(text) from public;
revoke all on function private.has_received(uuid, bigint) from public;
revoke all on function private.submit_review_impl(bigint, integer, text) from public;
revoke all on function private.delete_my_review_impl(bigint) from public;
revoke all on function private.my_review_state_impl(bigint) from public;
revoke all on function private.get_product_reviews_impl(bigint, integer) from public;
grant execute on function private.submit_review_impl(bigint, integer, text) to authenticated;
grant execute on function private.delete_my_review_impl(bigint) to authenticated;
grant execute on function private.my_review_state_impl(bigint) to authenticated;
grant execute on function private.get_product_reviews_impl(bigint, integer) to anon, authenticated;

revoke all on function public.submit_review(bigint, integer, text) from public, anon;
revoke all on function public.delete_my_review(bigint) from public, anon;
revoke all on function public.my_review_state(bigint) from public, anon;
revoke all on function public.get_product_reviews(bigint, integer) from public;
grant execute on function public.submit_review(bigint, integer, text) to authenticated;
grant execute on function public.delete_my_review(bigint) to authenticated;
grant execute on function public.my_review_state(bigint) to authenticated;
grant execute on function public.get_product_reviews(bigint, integer) to anon, authenticated;

-- ---------- 3. where the store delivers ----------
alter table public.store_settings
  add column delivery_mode text not null default 'everywhere' check (delivery_mode in ('everywhere', 'listed')),
  add column delivery_days_min integer not null default 3 check (delivery_days_min between 0 and 60),
  add column delivery_days_max integer not null default 7 check (delivery_days_max between 0 and 60),
  add constraint delivery_days_in_order check (delivery_days_min <= delivery_days_max);

-- A rule for one PIN code ("400001") or for every PIN code that starts the same way ("400").
-- The longest matching rule wins. Empty days mean "the store's usual days".
create table public.delivery_areas (
  id bigint generated always as identity primary key,
  prefix text not null unique check (prefix ~ '^[1-9][0-9]{0,5}$'),
  label text check (char_length(label) <= 60),
  is_serviceable boolean not null default true,
  days_min integer check (days_min between 0 and 60),
  days_max integer check (days_max between 0 and 60),
  created_at timestamptz not null default now(),
  check (days_min is null or days_max is null or days_min <= days_max)
);

alter table public.delivery_areas enable row level security;

create policy "staff read delivery areas" on public.delivery_areas
  for select to authenticated using ((select private.has_role('admin', 'staff')));
create policy "admin adds delivery areas" on public.delivery_areas
  for insert to authenticated with check ((select private.has_role('admin')));
create policy "admin changes delivery areas" on public.delivery_areas
  for update to authenticated using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));
create policy "admin removes delivery areas" on public.delivery_areas
  for delete to authenticated using ((select private.has_role('admin')));

revoke all on public.delivery_areas from anon, authenticated;
grant select, insert, update, delete on public.delivery_areas to authenticated;

-- Does the store deliver to this PIN code, and in how many days?
create function private.pincode_answer(p_pincode text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_pin text := trim(coalesce(p_pincode, ''));
  v_settings public.store_settings;
  v_area public.delivery_areas;
  v_min integer;
  v_max integer;
begin
  if v_pin !~ '^[1-9][0-9]{5}$' then
    return jsonb_build_object('valid', false, 'serviceable', false);
  end if;
  select * into v_settings from public.store_settings where id;
  select * into v_area from public.delivery_areas a
  where v_pin like a.prefix || '%'
  order by length(a.prefix) desc
  limit 1;

  if found then
    v_min := coalesce(v_area.days_min, v_settings.delivery_days_min);
    v_max := coalesce(v_area.days_max, v_settings.delivery_days_max);
    return jsonb_build_object(
      'valid', true,
      'serviceable', v_area.is_serviceable,
      'days_min', least(v_min, v_max),
      'days_max', greatest(v_min, v_max),
      'label', v_area.label);
  end if;
  return jsonb_build_object(
    'valid', true,
    'serviceable', v_settings.delivery_mode = 'everywhere',
    'days_min', v_settings.delivery_days_min,
    'days_max', v_settings.delivery_days_max,
    'label', null);
end $$;

create function public.check_pincode(p_pincode text)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.pincode_answer(p_pincode);
$$;

-- No order can be placed for an address the store does not deliver to.
create function private.check_order_pincode()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_answer jsonb := private.pincode_answer(new.ship_pincode);
begin
  if (v_answer ->> 'valid')::boolean and not (v_answer ->> 'serviceable')::boolean then
    raise exception 'We do not deliver to PIN code % yet. Choose another address.', new.ship_pincode using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger orders_check_pincode
  before insert on public.orders
  for each row execute function private.check_order_pincode();

revoke all on function private.pincode_answer(text) from public;
revoke all on function private.check_order_pincode() from public;
grant execute on function private.pincode_answer(text) to anon, authenticated;
revoke all on function public.check_pincode(text) from public;
grant execute on function public.check_pincode(text) to anon, authenticated;
