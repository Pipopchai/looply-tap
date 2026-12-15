-- Finder chat: whoever taps a tag that has an owner sees the owner's message (and phone, only if the owner chose
-- to show it) and can chat with the owner without signing up and without either side's phone number.
-- The finder is anonymous: their browser keeps a random token; only its SHA-256 is stored.
-- Messages can carry one photo (small JPEG, kept in the row) or a map location.
-- The chat is wiped when the owner taps the tag again (got the item back), and anything left after 30 days.
-- Everything goes through the functions below; nobody reads or writes the tables directly except owners reading.

alter table public.items add column if not exists finder_phone text
  check (finder_phone is null or finder_phone ~ '^[0-9+ -]{6,20}$');

create table if not exists public.finder_threads (
  id uuid primary key default gen_random_uuid(),
  tag_code text not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid references public.items (id) on delete cascade,
  finder_hash text not null,
  finder_name text check (finder_name is null or char_length(finder_name) <= 30),
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  owner_seen_at timestamptz,
  finder_seen_at timestamptz,
  blocked boolean not null default false,
  closed_at timestamptz,
  unique (tag_code, finder_hash)
);
create index if not exists finder_threads_owner on public.finder_threads (owner_id, last_at desc);
alter table public.finder_threads enable row level security;
revoke all on public.finder_threads from anon, authenticated;

create table if not exists public.finder_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.finder_threads (id) on delete cascade,
  sender text not null check (sender in ('finder', 'owner')),
  body text check (body is null or char_length(body) <= 500),
  photo text check (photo is null or (photo like 'data:image/jpeg;base64,%' and char_length(photo) <= 400000)),
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  created_at timestamptz not null default now(),
  pushed_at timestamptz,
  check (body is not null or photo is not null or (lat is not null and lng is not null))
);
create index if not exists finder_messages_thread on public.finder_messages (thread_id, id);
create index if not exists finder_messages_topush on public.finder_messages (created_at) where pushed_at is null and sender = 'finder';
alter table public.finder_messages enable row level security;
revoke all on public.finder_messages from anon, authenticated;

create or replace function public.finder_hash(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest('looply-finder:' || p_token, 'sha256'), 'hex')
$$;
revoke all on function public.finder_hash(text) from public, anon, authenticated;

-- messages of one thread as json, oldest first (last 100)
create or replace function public.finder_msgs(p_thread uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'from', m.sender, 'body', m.body, 'photo', m.photo,
    'lat', m.lat, 'lng', m.lng, 'at', m.created_at) order by m.id), '[]'::jsonb)
  from (select * from public.finder_messages where thread_id = p_thread order by id desc limit 100) m
$$;
revoke all on function public.finder_msgs(uuid) from public, anon, authenticated;

-- Finder: what the owner wants a finder to see, and this finder's chat (by token) if any.
-- status: owned | unknown (no such tag, not claimed, or no item on it)
create or replace function public.finder_view(p_tag_code text, p_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_tc text := upper(trim(coalesce(p_tag_code, ''))); v_item public.items%rowtype; v_th public.finder_threads%rowtype;
begin
  select i.* into v_item from public.items i join public.tags g on g.id = i.tag_id
    where g.tag_code = v_tc limit 1;
  if not found then return jsonb_build_object('status', 'unknown'); end if;
  if coalesce(length(p_token), 0) >= 32 then
    select * into v_th from public.finder_threads t where t.tag_code = v_tc and t.finder_hash = public.finder_hash(p_token);
    if found then update public.finder_threads set finder_seen_at = now() where id = v_th.id; end if;
  end if;
  return jsonb_build_object('status', 'owned', 'name', v_item.name, 'cat', v_item.category, 'message', v_item.message,
    'phone', v_item.finder_phone,
    'chat', case when v_th.id is null then null else jsonb_build_object('blocked', v_th.blocked, 'closed', v_th.closed_at is not null,
      'name', v_th.finder_name, 'msgs', case when v_th.closed_at is null then public.finder_msgs(v_th.id) else '[]'::jsonb end) end);
end $$;

-- Finder: send one message. status: ok | unknown | blocked | closed | too_many | bad
create or replace function public.finder_send(p_tag_code text, p_token text, p_body text default null, p_photo text default null,
  p_lat double precision default null, p_lng double precision default null, p_name text default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_tc text := upper(trim(coalesce(p_tag_code, ''))); v_item public.items%rowtype; v_th public.finder_threads%rowtype;
  v_hash text; v_body text := nullif(left(trim(coalesce(p_body, '')), 500), '');
begin
  if coalesce(length(p_token), 0) < 32 then return 'bad'; end if;
  if v_body is null and p_photo is null and (p_lat is null or p_lng is null) then return 'bad'; end if;
  if p_photo is not null and (p_photo not like 'data:image/jpeg;base64,%' or length(p_photo) > 400000) then return 'bad'; end if;
  select i.* into v_item from public.items i join public.tags g on g.id = i.tag_id where g.tag_code = v_tc limit 1;
  if not found then return 'unknown'; end if;
  v_hash := public.finder_hash(p_token);
  select * into v_th from public.finder_threads t where t.tag_code = v_tc and t.finder_hash = v_hash for update;
  if found then
    if v_th.blocked then return 'blocked'; end if;
    if v_th.closed_at is not null then return 'closed'; end if;
    if (select count(*) from public.finder_messages m where m.thread_id = v_th.id and m.sender = 'finder'
          and m.created_at > now() - interval '1 hour') >= 20 then return 'too_many'; end if;
    if p_photo is not null and (select count(*) from public.finder_messages m where m.thread_id = v_th.id and m.photo is not null) >= 10 then
      return 'too_many'; end if;
  else
    -- at most 5 new finders per tag a day, so nobody can flood an owner
    if (select count(*) from public.finder_threads t where t.tag_code = v_tc and t.created_at > now() - interval '1 day') >= 5 then
      return 'too_many'; end if;
    insert into public.finder_threads (tag_code, owner_id, item_id, finder_hash, finder_name)
      values (v_tc, v_item.owner_id, v_item.id, v_hash, nullif(left(trim(coalesce(p_name, '')), 30), ''))
      returning * into v_th;
  end if;
  insert into public.finder_messages (thread_id, sender, body, photo, lat, lng) values (v_th.id, 'finder', v_body, p_photo, p_lat, p_lng);
  update public.finder_threads set last_at = now(), finder_seen_at = now(),
    finder_name = coalesce(finder_name, nullif(left(trim(coalesce(p_name, '')), 30), '')) where id = v_th.id;
  return 'ok';
end $$;

-- Owner: my open chats, newest first, with item and unread count.
create or replace function public.owner_inbox()
returns table (id uuid, tag_code text, item_id uuid, item_name text, finder_name text, last_at timestamptz, unread int, last_body text, blocked boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.tag_code, t.item_id, i.name, t.finder_name, t.last_at,
    (select count(*) from public.finder_messages m where m.thread_id = t.id and m.sender = 'finder'
       and m.created_at > coalesce(t.owner_seen_at, '-infinity'))::int,
    (select coalesce(m.body, case when m.photo is not null then '📷 รูปภาพ' else '📍 ตำแหน่ง' end)
       from public.finder_messages m where m.thread_id = t.id order by m.id desc limit 1),
    t.blocked
  from public.finder_threads t left join public.items i on i.id = t.item_id
  where t.owner_id = auth.uid() and t.closed_at is null
    and exists (select 1 from public.finder_messages m where m.thread_id = t.id)
  order by t.last_at desc limit 50
$$;

-- Owner: one chat (marks it read).
create or replace function public.owner_thread(p_thread uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_th public.finder_threads%rowtype;
begin
  select * into v_th from public.finder_threads t where t.id = p_thread and t.owner_id = auth.uid() and t.closed_at is null;
  if not found then return jsonb_build_object('status', 'gone'); end if;
  update public.finder_threads set owner_seen_at = now() where id = v_th.id;
  return jsonb_build_object('status', 'ok', 'tag_code', v_th.tag_code, 'item_id', v_th.item_id, 'name', v_th.finder_name,
    'blocked', v_th.blocked, 'msgs', public.finder_msgs(v_th.id));
end $$;

-- Owner: reply. status: ok | gone | bad | too_many
create or replace function public.owner_send(p_thread uuid, p_body text default null, p_photo text default null,
  p_lat double precision default null, p_lng double precision default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_th public.finder_threads%rowtype; v_body text := nullif(left(trim(coalesce(p_body, '')), 500), '');
begin
  select * into v_th from public.finder_threads t where t.id = p_thread and t.owner_id = auth.uid() and t.closed_at is null for update;
  if not found then return 'gone'; end if;
  if v_body is null and p_photo is null and (p_lat is null or p_lng is null) then return 'bad'; end if;
  if p_photo is not null and (p_photo not like 'data:image/jpeg;base64,%' or length(p_photo) > 400000) then return 'bad'; end if;
  if (select count(*) from public.finder_messages m where m.thread_id = v_th.id and m.sender = 'owner'
        and m.created_at > now() - interval '1 hour') >= 40 then return 'too_many'; end if;
  insert into public.finder_messages (thread_id, sender, body, photo, lat, lng) values (v_th.id, 'owner', v_body, p_photo, p_lat, p_lng);
  update public.finder_threads set last_at = now(), owner_seen_at = now() where id = v_th.id;
  return 'ok';
end $$;

-- Owner: block (or unblock) a finder; a blocked finder can no longer send.
create or replace function public.owner_block(p_thread uuid, p_block boolean default true)
returns void language sql volatile security definer set search_path = '' as $$
  update public.finder_threads set blocked = p_block where id = p_thread and owner_id = auth.uid()
$$;

-- Owner tapped their tag (got the item back): wipe its chats. Returns how many chats were closed.
create or replace function public.finder_clear(p_tag_code text)
returns int language plpgsql volatile security definer set search_path = '' as $$
declare v_n int;
begin
  delete from public.finder_messages m using public.finder_threads t
    where m.thread_id = t.id and t.owner_id = auth.uid() and t.tag_code = upper(trim(coalesce(p_tag_code, ''))) and t.closed_at is null;
  update public.finder_threads set closed_at = now(), finder_name = null
    where owner_id = auth.uid() and tag_code = upper(trim(coalesce(p_tag_code, ''))) and closed_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- push-due (service role): finder messages not announced yet, and marking them.
create or replace function public.finder_to_push()
returns table (thread_id uuid, owner_id uuid, item_name text, n int)
language sql stable security definer set search_path = '' as $$
  select t.id, t.owner_id, i.name, count(*)::int
  from public.finder_messages m join public.finder_threads t on t.id = m.thread_id left join public.items i on i.id = t.item_id
  where m.sender = 'finder' and m.pushed_at is null and t.closed_at is null and not t.blocked and m.created_at > now() - interval '1 day'
  group by t.id, t.owner_id, i.name limit 200
$$;
create or replace function public.finder_mark_pushed(p_threads uuid[])
returns void language sql volatile security definer set search_path = '' as $$
  update public.finder_messages set pushed_at = now() where thread_id = any(p_threads) and sender = 'finder' and pushed_at is null
$$;

revoke all on function public.finder_view(text, text), public.finder_send(text, text, text, text, double precision, double precision, text) from public;
grant execute on function public.finder_view(text, text), public.finder_send(text, text, text, text, double precision, double precision, text) to anon, authenticated;
revoke all on function public.owner_inbox(), public.owner_thread(uuid), public.owner_send(uuid, text, text, double precision, double precision),
  public.owner_block(uuid, boolean), public.finder_clear(text) from public, anon;
grant execute on function public.owner_inbox(), public.owner_thread(uuid), public.owner_send(uuid, text, text, double precision, double precision),
  public.owner_block(uuid, boolean), public.finder_clear(text) to authenticated;
revoke all on function public.finder_to_push(), public.finder_mark_pushed(uuid[]) from public, anon, authenticated;
grant execute on function public.finder_to_push(), public.finder_mark_pushed(uuid[]) to service_role;

-- Nothing kept longer than needed (PDPA): closed chats after 7 days, any chat 30 days after its last message.
do $$
begin
  perform cron.unschedule('finder-cleanup') where exists (select 1 from cron.job where jobname = 'finder-cleanup');
  perform cron.schedule('finder-cleanup', '17 3 * * *', $c$
    delete from public.finder_threads where (closed_at is not null and closed_at < now() - interval '7 days') or last_at < now() - interval '30 days'
  $c$);
end $$;
