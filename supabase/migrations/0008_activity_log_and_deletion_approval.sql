-- 0008: activity log, and a deletion workflow with approval and a recycle bin.
--
-- Products and categories are never deleted in one step any more:
--   staff "Request deletion"  -> item is hidden from the store, request waits for an admin
--   admin approves             -> item moves to the Recycle Bin (deleted_at is set)
--   admin rejects              -> item is shown again as it was
--   admin deletes themselves   -> item goes straight to the Recycle Bin (recorded as approved by them)
--   from the Recycle Bin       -> Restore (comes back hidden) or delete for good (app asks for the password)
-- Every step records who did it.

-- ---------- activity log ----------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  action text not null check (char_length(action) between 2 and 60),
  entity_type text,
  entity_id text,
  summary text check (char_length(summary) <= 500),
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);
alter table public.audit_logs enable row level security;
create policy "admin reads activity" on public.audit_logs for select to authenticated
  using ((select private.has_role('admin')));
grant select on public.audit_logs to authenticated;

create function private.write_log(p_action text, p_entity text, p_entity_id text, p_summary text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (actor_id, actor_email, action, entity_type, entity_id, summary)
  values ((select auth.uid()), (select email from auth.users where id = (select auth.uid())),
    p_action, p_entity, p_entity_id, left(p_summary, 500));
end $$;

create function private.log_admin_action_impl(p_action text, p_entity text, p_entity_id text, p_summary text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.has_role('admin', 'staff')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
  perform private.write_log(p_action, p_entity, p_entity_id, p_summary);
end $$;

create function public.log_admin_action(p_action text, p_entity text, p_entity_id text, p_summary text)
returns void language sql security invoker set search_path = '' as $$
  select private.log_admin_action_impl(p_action, p_entity, p_entity_id, p_summary);
$$;

-- ---------- recycle bin columns ----------
alter table public.products
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users (id) on delete set null;
alter table public.categories
  add column deleted_at timestamptz,
  add column deleted_by uuid references auth.users (id) on delete set null;
create index products_deleted_by_idx on public.products (deleted_by);
create index categories_deleted_by_idx on public.categories (deleted_by);

-- ---------- deletion requests ----------
create type public.deletion_entity as enum ('product', 'category');
create type public.request_status as enum ('pending', 'approved', 'rejected');

create table public.deletion_requests (
  id bigint generated always as identity primary key,
  entity_type public.deletion_entity not null,
  entity_id bigint not null,
  entity_name text not null,
  reason text check (char_length(reason) <= 500),
  was_active boolean not null,
  status public.request_status not null default 'pending',
  requested_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  decision_note text check (char_length(decision_note) <= 500)
);
create unique index deletion_requests_one_pending on public.deletion_requests (entity_type, entity_id) where status = 'pending';
create index deletion_requests_requested_by_idx on public.deletion_requests (requested_by);
create index deletion_requests_decided_by_idx on public.deletion_requests (decided_by);
create index deletion_requests_recent_idx on public.deletion_requests (requested_at desc);
alter table public.deletion_requests enable row level security;
create policy "staff read deletion requests" on public.deletion_requests for select to authenticated
  using ((select private.has_role('admin', 'staff')));
grant select on public.deletion_requests to authenticated;

-- Request deletion of a product or category. An admin's own request is approved on the spot.
create function private.request_deletion_impl(p_entity public.deletion_entity, p_id bigint, p_reason text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_admin boolean := (select private.has_role('admin'));
  v_name text;
  v_active boolean;
  v_deleted timestamptz;
  v_left integer;
  v_reason text := nullif(trim(left(coalesce(p_reason, ''), 500)), '');
begin
  if not (select private.has_role('admin', 'staff')) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;

  if p_entity = 'product' then
    select name || coalesce(', ' || size_label, ''), is_active, deleted_at into v_name, v_active, v_deleted
    from public.products where id = p_id for update;
  else
    select name, is_active, deleted_at into v_name, v_active, v_deleted
    from public.categories where id = p_id for update;
    select count(*) into v_left from public.products where category_id = p_id and deleted_at is null;
    if v_left > 0 then
      raise exception 'This category still has % %. Move or delete them first.', v_left, case when v_left = 1 then 'product' else 'products' end using errcode = 'P0001';
    end if;
  end if;

  if v_name is null then
    raise exception 'Not found.' using errcode = 'P0001';
  end if;
  if v_deleted is not null then
    raise exception 'This is already in the Recycle Bin.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.deletion_requests where entity_type = p_entity and entity_id = p_id and status = 'pending') then
    raise exception 'A deletion request for this is already waiting for an admin.' using errcode = 'P0001';
  end if;

  if v_admin then
    if p_entity = 'product' then
      update public.products set is_active = false, deleted_at = now(), deleted_by = v_user where id = p_id;
    else
      update public.categories set is_active = false, deleted_at = now(), deleted_by = v_user where id = p_id;
    end if;
    insert into public.deletion_requests (entity_type, entity_id, entity_name, reason, was_active, status, requested_by, decided_by, decided_at)
    values (p_entity, p_id, v_name, v_reason, v_active, 'approved', v_user, v_user, now());
    perform private.write_log('moved_to_bin', p_entity::text, p_id::text, v_name);
    return 'binned';
  end if;

  if p_entity = 'product' then
    update public.products set is_active = false where id = p_id;
  else
    update public.categories set is_active = false where id = p_id;
  end if;
  insert into public.deletion_requests (entity_type, entity_id, entity_name, reason, was_active, requested_by)
  values (p_entity, p_id, v_name, v_reason, v_active, v_user);
  perform private.write_log('requested_deletion', p_entity::text, p_id::text, v_name || coalesce(' (' || v_reason || ')', ''));
  return 'requested';
end $$;

-- Admin approves (to the Recycle Bin) or rejects (shown again as before) a pending request.
create function private.decide_deletion_impl(p_request_id bigint, p_approve boolean, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_request public.deletion_requests;
begin
  if not (select private.has_role('admin')) then
    raise exception 'Only an admin can approve or reject deletions.' using errcode = '42501';
  end if;
  select * into v_request from public.deletion_requests where id = p_request_id for update;
  if not found or v_request.status <> 'pending' then
    raise exception 'This request has already been decided.' using errcode = 'P0001';
  end if;

  if p_approve then
    if v_request.entity_type = 'product' then
      update public.products set is_active = false, deleted_at = now(), deleted_by = v_user where id = v_request.entity_id;
    else
      update public.categories set is_active = false, deleted_at = now(), deleted_by = v_user where id = v_request.entity_id;
    end if;
  else
    if v_request.entity_type = 'product' then
      update public.products set is_active = v_request.was_active where id = v_request.entity_id and deleted_at is null;
    else
      update public.categories set is_active = v_request.was_active where id = v_request.entity_id and deleted_at is null;
    end if;
  end if;

  update public.deletion_requests
  set status = case when p_approve then 'approved' else 'rejected' end::public.request_status,
      decided_by = v_user, decided_at = now(),
      decision_note = nullif(trim(left(coalesce(p_note, ''), 500)), '')
  where id = p_request_id;
  perform private.write_log(case when p_approve then 'approved_deletion' else 'rejected_deletion' end,
    v_request.entity_type::text, v_request.entity_id::text, v_request.entity_name);
end $$;

-- Take something out of the Recycle Bin. It comes back hidden, so the admin can check it first.
create function private.restore_from_bin_impl(p_entity public.deletion_entity, p_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  if not (select private.has_role('admin')) then
    raise exception 'Only an admin can restore.' using errcode = '42501';
  end if;
  if p_entity = 'product' then
    update public.products set deleted_at = null, deleted_by = null where id = p_id and deleted_at is not null
    returning name into v_name;
  else
    update public.categories set deleted_at = null, deleted_by = null where id = p_id and deleted_at is not null
    returning name into v_name;
  end if;
  if v_name is null then
    raise exception 'Not found in the Recycle Bin.' using errcode = 'P0001';
  end if;
  perform private.write_log('restored', p_entity::text, p_id::text, v_name);
end $$;

create function public.request_deletion(p_entity public.deletion_entity, p_id bigint, p_reason text default null)
returns text language sql security invoker set search_path = '' as $$
  select private.request_deletion_impl(p_entity, p_id, p_reason);
$$;
create function public.decide_deletion(p_request_id bigint, p_approve boolean, p_note text default null)
returns void language sql security invoker set search_path = '' as $$
  select private.decide_deletion_impl(p_request_id, p_approve, p_note);
$$;
create function public.restore_from_bin(p_entity public.deletion_entity, p_id bigint)
returns void language sql security invoker set search_path = '' as $$
  select private.restore_from_bin_impl(p_entity, p_id);
$$;

revoke all on function private.write_log(text, text, text, text) from public;
revoke all on function private.log_admin_action_impl(text, text, text, text) from public;
revoke all on function private.request_deletion_impl(public.deletion_entity, bigint, text) from public;
revoke all on function private.decide_deletion_impl(bigint, boolean, text) from public;
revoke all on function private.restore_from_bin_impl(public.deletion_entity, bigint) from public;
grant execute on function private.log_admin_action_impl(text, text, text, text) to authenticated;
grant execute on function private.request_deletion_impl(public.deletion_entity, bigint, text) to authenticated;
grant execute on function private.decide_deletion_impl(bigint, boolean, text) to authenticated;
grant execute on function private.restore_from_bin_impl(public.deletion_entity, bigint) to authenticated;
revoke all on function public.log_admin_action(text, text, text, text) from public, anon;
revoke all on function public.request_deletion(public.deletion_entity, bigint, text) from public, anon;
revoke all on function public.decide_deletion(bigint, boolean, text) from public, anon;
revoke all on function public.restore_from_bin(public.deletion_entity, bigint) from public, anon;
grant execute on function public.log_admin_action(text, text, text, text) to authenticated;
grant execute on function public.request_deletion(public.deletion_entity, bigint, text) to authenticated;
grant execute on function public.decide_deletion(bigint, boolean, text) to authenticated;
grant execute on function public.restore_from_bin(public.deletion_entity, bigint) to authenticated;

-- ---------- only binned items can be deleted for good, and only by an admin ----------
alter policy "staff remove products" on public.products
  using (deleted_at is not null and (select private.has_role('admin')));
alter policy "staff remove products" on public.products rename to "admin removes binned products";
alter policy "staff remove categories" on public.categories
  using (deleted_at is not null and (select private.has_role('admin')));
alter policy "staff remove categories" on public.categories rename to "admin removes binned categories";
