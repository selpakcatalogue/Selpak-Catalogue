-- Phase 2: subcategories (one level: a category can sit under a top-level category)
-- and an announcement line for the top of every store page.

alter table public.categories
  add column parent_id bigint references public.categories (id) on delete set null;

create index categories_parent_id_idx on public.categories (parent_id);

-- Only one level deep: a parent must be a top-level category, a category that already has
-- subcategories cannot itself be moved under another one, and nothing sits under itself.
create function private.check_category_parent()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.parent_id = new.id then
    raise exception 'A category cannot sit under itself.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.categories where id = new.parent_id and parent_id is not null) then
    raise exception 'Choose a main category as the parent, not a subcategory.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.categories where id = new.parent_id and deleted_at is not null) then
    raise exception 'That category is in the Recycle Bin.' using errcode = 'P0001';
  end if;
  if new.id is not null and exists (select 1 from public.categories where parent_id = new.id and deleted_at is null) then
    raise exception 'This category has its own subcategories, so it cannot go under another one.' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function private.check_category_parent() from public;

create trigger categories_check_parent
  before insert or update of parent_id on public.categories
  for each row execute function private.check_category_parent();

-- A category that still has subcategories (outside the Recycle Bin) cannot be deleted.
create or replace function private.request_deletion_impl(p_entity public.deletion_entity, p_id bigint, p_reason text)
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
    select count(*) into v_left from public.categories where parent_id = p_id and deleted_at is null;
    if v_left > 0 then
      raise exception 'This category still has % %. Move or delete them first.', v_left, case when v_left = 1 then 'subcategory' else 'subcategories' end using errcode = 'P0001';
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

-- Announcement line shown above the header (empty = no line).
alter table public.store_settings
  add column announcement text check (char_length(announcement) <= 140),
  add column announcement_link text check (announcement_link ~ '^/[A-Za-z0-9/_?=&.-]*$');
