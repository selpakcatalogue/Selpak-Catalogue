-- Phase 6: in-app notifications for customers. When the store changes an order's status,
-- the customer finds a note under Account → Notifications (no email or SMS yet).
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  body text check (char_length(body) <= 500),
  link text check (link ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

-- Each person sees only their own notes, and can only mark them as read.
create policy "own notifications are readable" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own notifications can be marked read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- A status change made by someone other than the customer (the store) becomes a notification.
create function private.notify_order_event()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_title text;
  v_body text;
begin
  select * into v_order from public.orders where id = new.order_id;
  if not found or new.created_by is not distinct from v_order.user_id then
    return null;
  end if;

  v_title := case new.status
    when 'confirmed' then 'Order ' || v_order.order_number || ' is confirmed'
    when 'packed' then 'Order ' || v_order.order_number || ' is packed'
    when 'shipped' then 'Order ' || v_order.order_number || ' is on its way'
    when 'delivered' then 'Order ' || v_order.order_number || ' was delivered'
    when 'cancelled' then 'Order ' || v_order.order_number || ' was cancelled'
    else null
  end;
  if v_title is null then
    return null;
  end if;

  v_body := case new.status
    when 'confirmed' then 'We are getting it ready.'
    when 'packed' then 'It will be handed to the courier soon.'
    when 'shipped' then coalesce('Courier: ' || v_order.courier || coalesce(', tracking number ' || v_order.tracking_number, '') || '.', 'It will reach you soon.')
    when 'delivered' then 'Thank you for shopping with us.'
    when 'cancelled' then coalesce(nullif(trim(new.note), ''), 'The store cancelled this order.')
  end;

  insert into public.notifications (user_id, title, body, link)
  values (v_order.user_id, v_title, left(v_body, 500), '/account/orders/' || v_order.id);
  return null;
end $$;

revoke all on function private.notify_order_event() from public;

create trigger order_events_notify
  after insert on public.order_events
  for each row execute function private.notify_order_event();
