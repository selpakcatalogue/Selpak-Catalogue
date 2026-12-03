-- Wrong-try limits: five wrong passwords or emailed codes, then a wait that grows
-- (15 minutes, then 1 hour, then 7 hours). A right answer, or a quiet day, starts the count again.
--
-- What is counted (p_kind):
--   password          sign-in with email and password (store and admin)
--   reset_code        the emailed code on the forgot-password page
--   reset_send        asking for a reset email (each email counts, so nobody can flood an inbox)
--   current_password  typing the current password again while signed in
--                     (changing the password, deleting for good in the admin panel)
--
-- Who is counted:
--   signed-out kinds  the email address together with the network address the tries come from,
--                     so a stranger typing wrong codes for someone's email locks only themselves
--   current_password  the signed-in account
--
-- This guards the store's own forms. The sign-in server keeps its own per-network limits as well.

create table private.attempt_limits (
  key_hash text primary key,                      -- sha256 of kind + who, never the email itself
  kind text not null,
  fails smallint not null default 0,              -- wrong tries since the last lock
  strikes smallint not null default 0,            -- how many locks so far; decides how long the next one is
  last_fail_at timestamptz not null default now(),
  locked_until timestamptz
);
alter table private.attempt_limits enable row level security;
revoke all on table private.attempt_limits from public, anon, authenticated;
create index attempt_limits_last_fail_at_idx on private.attempt_limits (last_fail_at);

-- The row key for this caller, or null when the kind or the caller cannot be counted.
create function private.attempt_key(p_kind text, p_email text)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_headers json := nullif(current_setting('request.headers', true), '')::json;
  v_who text;
  v_ip text;
begin
  if p_kind = 'current_password' then
    v_who := (select auth.uid())::text;
    if v_who is null then return null; end if;
  elsif p_kind in ('password', 'reset_code', 'reset_send') then
    v_who := lower(trim(coalesce(p_email, '')));
    if v_who = '' or length(v_who) > 254 then return null; end if;
    v_ip := coalesce(
      nullif(trim(v_headers ->> 'cf-connecting-ip'), ''),
      nullif(trim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1)), ''),
      'unknown');
    v_who := v_who || '|' || v_ip;
  else
    return null;
  end if;
  return encode(sha256(convert_to(p_kind || ':' || v_who, 'UTF8')), 'hex');
end;
$$;

-- The answer every function gives. "wait_seconds" is measured by the database's own clock, so a
-- phone or computer whose clock is wrong still shows the right countdown.
create function private.attempt_answer(p_allowed boolean, p_locked_until timestamptz, p_left integer)
returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'allowed', p_allowed,
    'locked_until', p_locked_until,
    'wait_seconds', case when p_locked_until is null then 0 else greatest(0, ceil(extract(epoch from (p_locked_until - now()))))::integer end,
    'left', p_left);
$$;

-- Read only: is this caller locked, and how many tries are left?
create function private.attempt_status_impl(p_kind text, p_email text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_key text := private.attempt_key(p_kind, p_email);
  v_row private.attempt_limits;
begin
  if v_key is null then return private.attempt_answer(true, null, null); end if;
  select * into v_row from private.attempt_limits where key_hash = v_key;
  if not found or v_row.last_fail_at < now() - interval '24 hours' then
    return private.attempt_answer(true, null, 5);
  end if;
  if v_row.locked_until is not null and v_row.locked_until > now() then
    return private.attempt_answer(false, v_row.locked_until, 0);
  end if;
  return private.attempt_answer(true, null, 5 - v_row.fails);
end;
$$;

-- Count one wrong try (or one reset email).
-- "allowed" is false when the caller was already locked before this call: that try must not go ahead.
-- When this call is the fifth, "allowed" is still true (the try happened) and "locked_until" is set.
create function private.attempt_failed_impl(p_kind text, p_email text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := private.attempt_key(p_kind, p_email);
  v_row private.attempt_limits;
begin
  if v_key is null then return private.attempt_answer(true, null, null); end if;

  insert into private.attempt_limits (key_hash, kind) values (v_key, p_kind) on conflict (key_hash) do nothing;
  select * into v_row from private.attempt_limits where key_hash = v_key for update;

  -- A quiet day forgives everything.
  if v_row.last_fail_at < now() - interval '24 hours' then
    v_row.fails := 0;
    v_row.strikes := 0;
    v_row.locked_until := null;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    return private.attempt_answer(false, v_row.locked_until, 0);
  end if;

  v_row.fails := v_row.fails + 1;
  v_row.locked_until := null;
  if v_row.fails >= 5 then
    v_row.strikes := least(v_row.strikes + 1, 100);
    v_row.fails := 0;
    v_row.locked_until := now() + case v_row.strikes
      when 1 then interval '15 minutes'
      when 2 then interval '1 hour'
      else interval '7 hours'
    end;
  end if;

  update private.attempt_limits
    set fails = v_row.fails, strikes = v_row.strikes, locked_until = v_row.locked_until, last_fail_at = now()
    where key_hash = v_key;

  -- Housekeeping: rows nobody has touched for a week are of no use.
  delete from private.attempt_limits where last_fail_at < now() - interval '7 days';

  return private.attempt_answer(true, v_row.locked_until, case when v_row.locked_until is null then 5 - v_row.fails else 0 end);
end;
$$;

-- The signed-in person got it right: start their counts again.
-- Only their own counts (their email from this network, and their account) can be cleared this way.
create function private.attempt_succeeded_impl(p_kinds text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := (select auth.jwt()) ->> 'email';
  v_kind text;
  v_key text;
begin
  if (select auth.uid()) is null or p_kinds is null then return; end if;
  foreach v_kind in array p_kinds[1:8] loop
    v_key := private.attempt_key(v_kind, v_email);
    if v_key is not null then
      update private.attempt_limits set fails = 0, strikes = 0, locked_until = null where key_hash = v_key;
    end if;
  end loop;
end;
$$;

-- What the site calls.
create function public.attempt_status(p_kind text, p_email text default null)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.attempt_status_impl(p_kind, p_email);
$$;

create function public.attempt_failed(p_kind text, p_email text default null)
returns jsonb
language sql security invoker set search_path = '' as $$
  select private.attempt_failed_impl(p_kind, p_email);
$$;

create function public.attempt_succeeded(p_kinds text[])
returns void
language sql security invoker set search_path = '' as $$
  select private.attempt_succeeded_impl(p_kinds);
$$;

revoke all on function private.attempt_key(text, text) from public;
revoke all on function private.attempt_answer(boolean, timestamptz, integer) from public;
revoke all on function private.attempt_status_impl(text, text) from public;
revoke all on function private.attempt_failed_impl(text, text) from public;
revoke all on function private.attempt_succeeded_impl(text[]) from public;
grant execute on function private.attempt_status_impl(text, text) to anon, authenticated;
grant execute on function private.attempt_failed_impl(text, text) to anon, authenticated;
grant execute on function private.attempt_succeeded_impl(text[]) to authenticated;

revoke all on function public.attempt_status(text, text) from public;
revoke all on function public.attempt_failed(text, text) from public;
revoke all on function public.attempt_succeeded(text[]) from public, anon;
grant execute on function public.attempt_status(text, text) to anon, authenticated;
grant execute on function public.attempt_failed(text, text) to anon, authenticated;
grant execute on function public.attempt_succeeded(text[]) to authenticated;
