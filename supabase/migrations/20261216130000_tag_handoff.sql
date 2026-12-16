-- Tag hand-off for the app installed on the iPhone home screen.
-- On iPhone a tag tap opens /t/<tag> in Safari, which has storage and sign-in apart from the installed app.
-- When the tag is new (not tied to any item yet), the Safari page parks the tag number here; the installed app
-- picks it up when it opens, asks "register it?", and goes on to the usual activation-code step.
-- Parking a tag never registers it: the activation code from inside the package is still required.
--
-- Who may pick it up:
--   * Safari signed in  -> only the same account (user_id).
--   * Safari signed out -> only a phone with the same network address AND the same device details
--     (iOS version, screen size, time zone, language). Both are kept only as one salted SHA-256 hash.
-- A parked tag lives at most 10 minutes and is handed out once.
create table if not exists public.tag_handoffs (
  id bigint generated always as identity primary key,
  tag_code text not null,
  user_id uuid references auth.users (id) on delete cascade,
  dev_hash text,
  created_at timestamptz not null default now(),
  check (user_id is not null or dev_hash is not null)
);
create index if not exists tag_handoffs_user on public.tag_handoffs (user_id, created_at);
create index if not exists tag_handoffs_dev on public.tag_handoffs (dev_hash, created_at);
alter table public.tag_handoffs enable row level security;
-- no policies: only the functions below touch this table
revoke all on public.tag_handoffs from public, anon, authenticated;

-- hash of the caller's network address + device details; null when the address is not known
create or replace function public.tag_handoff_dev(p_dev text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare h json; v_ip text;
begin
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  v_ip := nullif(trim(coalesce(h ->> 'cf-connecting-ip', split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1))), '');
  if v_ip is null or coalesce(trim(p_dev), '') = '' then return null; end if;
  return encode(extensions.digest('looply-taphand:' || v_ip || '|' || left(trim(p_dev), 200), 'sha256'), 'hex');
end $$;

-- the tag may be handed on only while no item uses it, and (for a signed-in caller) it is not someone else's
create or replace function public.tag_handoff_ok(p_code text, p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tap_codes t where t.tag_code = p_code
                  and (t.claimed_by is null or p_uid is null or t.claimed_by = p_uid))
     and not exists (select 1 from public.items i join public.tags g on g.id = i.tag_id where g.tag_code = p_code)
$$;

-- Safari: park the tag. Returns 'ok', or why not: 'unknown' / 'taken' / 'no_link' / 'busy'.
create or replace function public.tag_handoff_put(p_tag_code text, p_dev text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := upper(trim(coalesce(p_tag_code, ''))); v_uid uuid := auth.uid(); v_dev text;
begin
  if v_code !~ '^[A-Z0-9]{8}$' or not exists (select 1 from public.tap_codes t where t.tag_code = v_code) then return 'unknown'; end if;
  if not public.tag_handoff_ok(v_code, v_uid) then return 'taken'; end if;
  v_dev := case when v_uid is null then public.tag_handoff_dev(p_dev) end;
  if v_uid is null and v_dev is null then return 'no_link'; end if;
  delete from public.tag_handoffs where created_at < now() - interval '10 minutes';
  if (select count(*) from public.tag_handoffs h
       where (v_uid is not null and h.user_id = v_uid) or (v_dev is not null and h.dev_hash = v_dev)) >= 10 then
    return 'busy';
  end if;
  -- one parked tag per person/phone: the newest tap wins
  delete from public.tag_handoffs h where (v_uid is not null and h.user_id = v_uid) or (v_dev is not null and h.dev_hash = v_dev);
  insert into public.tag_handoffs (tag_code, user_id, dev_hash) values (v_code, v_uid, v_dev);
  return 'ok';
end $$;

-- Installed app (signed in): take the newest parked tag meant for this person or this phone, once.
create or replace function public.tag_handoff_take(p_dev text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_dev text := public.tag_handoff_dev(p_dev); v_code text;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.tag_handoffs h where h.id = (
    select x.id from public.tag_handoffs x
     where x.created_at > now() - interval '10 minutes'
       and (x.user_id = v_uid or (x.user_id is null and v_dev is not null and x.dev_hash = v_dev))
     order by x.created_at desc limit 1)
  returning h.tag_code into v_code;
  if v_code is null or not public.tag_handoff_ok(v_code, v_uid) then return null; end if;
  return v_code;
end $$;

revoke all on function public.tag_handoff_dev(text), public.tag_handoff_ok(text, uuid) from public, anon, authenticated;
revoke all on function public.tag_handoff_put(text, text) from public;
grant execute on function public.tag_handoff_put(text, text) to anon, authenticated;
revoke all on function public.tag_handoff_take(text) from public, anon;
grant execute on function public.tag_handoff_take(text) to authenticated;
