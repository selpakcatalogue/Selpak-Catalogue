-- 0004: household categories, the contact form's inbox, and who the seller is.

-- ---------- seller details shown in the top bar, footer and contact page ----------
alter table public.store_settings
  add column seller_name text,
  add column seller_city text;

update public.store_settings
set seller_name = 'Hariom Marketing', seller_city = 'Mumbai', support_phone = '8169161409'
where id;

-- ---------- more household categories (empty until the store owner lists products) ----------
insert into public.categories (name, slug, description, sort_order) values
  ('Cleaning Supplies', 'cleaning-supplies', 'Floor, surface and glass cleaners', 7),
  ('Laundry Care', 'laundry-care', 'Detergents and fabric care', 8),
  ('Dishwashing', 'dishwashing', 'Dish wash liquids, bars and scrubbers', 9),
  ('Kitchen Essentials', 'kitchen-essentials', 'Foils, wraps and garbage bags', 10),
  ('Personal Care', 'personal-care', 'Soaps, hand wash and sanitisers', 11),
  ('Air Fresheners', 'air-fresheners', 'Room and bathroom fresheners', 12);

-- ---------- messages sent from the Contact page ----------
create table public.contact_messages (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  topic text not null check (char_length(topic) between 2 and 60),
  message text not null check (char_length(message) between 5 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

-- Anyone may send a message; it always arrives unread. Only staff can read, tick off or remove messages.
create policy "anyone sends a message" on public.contact_messages for insert to anon, authenticated
  with check (is_read = false);
create policy "staff read messages" on public.contact_messages for select to authenticated
  using ((select private.has_role('admin', 'staff')));
create policy "staff update messages" on public.contact_messages for update to authenticated
  using ((select private.has_role('admin', 'staff'))) with check ((select private.has_role('admin', 'staff')));
create policy "staff remove messages" on public.contact_messages for delete to authenticated
  using ((select private.has_role('admin', 'staff')));

grant insert on public.contact_messages to anon, authenticated;
grant select, update, delete on public.contact_messages to authenticated;
