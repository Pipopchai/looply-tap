-- Finder page only for lost items (user, 2026-12-15): when the owner has NOT reported the item lost, whoever taps
-- the tag sees only what the item is (photo, name) and the owner's nickname, with no message, phone or chat.
-- Chat, the owner's message and the phone (if shown) appear only in lost mode. "เจอแล้ว" (set_lost off) also
-- wipes the chats, like the owner's tap. Run after 20261215170000_lost_mode.sql. Safe to run twice.

create or replace function public.finder_view(p_tag_code text, p_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_tc text := upper(trim(coalesce(p_tag_code, ''))); v_item public.items%rowtype; v_th public.finder_threads%rowtype;
  v_owner text;
begin
  select i.* into v_item from public.items i join public.tags g on g.id = i.tag_id
    where g.tag_code = v_tc limit 1;
  if not found then return jsonb_build_object('status', 'unknown'); end if;
  -- the owner's nickname only (never the full name)
  select nullif(btrim(p.display_name), '') into v_owner from public.user_profiles p where p.user_id = v_item.owner_id;
  if v_item.lost_at is null then
    return jsonb_build_object('status', 'owned', 'lost', false, 'name', v_item.name, 'cat', v_item.category,
      'photo', v_item.photo_url, 'owner', v_owner);
  end if;
  if v_item.owner_id is distinct from auth.uid() then
    update public.items set lost_seen_at = now() where id = v_item.id;
  end if;
  if coalesce(length(p_token), 0) >= 32 then
    select * into v_th from public.finder_threads t where t.tag_code = v_tc and t.finder_hash = public.finder_hash(p_token);
    if found then update public.finder_threads set finder_seen_at = now() where id = v_th.id; end if;
  end if;
  return jsonb_build_object('status', 'owned', 'lost', true, 'name', v_item.name, 'cat', v_item.category,
    'photo', v_item.photo_url, 'owner', v_owner, 'message', v_item.message, 'phone', v_item.finder_phone,
    'chat', case when v_th.id is null then null else jsonb_build_object('blocked', v_th.blocked, 'closed', v_th.closed_at is not null,
      'name', v_th.finder_name, 'msgs', case when v_th.closed_at is null then public.finder_msgs(v_th.id) else '[]'::jsonb end) end);
end $$;

-- Finder: send one message. status: ok | unknown | not_lost | blocked | closed | too_many | bad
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
  -- chat is open only while the owner has reported the item lost
  if v_item.lost_at is null then return 'not_lost'; end if;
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

-- Owner: lost mode on/off. Off ("เจอแล้ว") also wipes the chats about this item, like tapping its tag.
create or replace function public.set_lost(p_item uuid, p_on boolean)
returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare v_at timestamptz; v_tc text;
begin
  update public.items set lost_at = case when p_on then coalesce(lost_at, now()) end,
    lost_seen_at = case when p_on then lost_seen_at end, lost_pushed_at = case when p_on then lost_pushed_at end
    where id = p_item and owner_id = auth.uid() returning lost_at into v_at;
  if not found then return null; end if;
  if not p_on then
    select g.tag_code into v_tc from public.items i join public.tags g on g.id = i.tag_id where i.id = p_item;
    if v_tc is not null then perform public.finder_clear(v_tc); end if;
  end if;
  return v_at;
end $$;

revoke all on function public.finder_view(text, text), public.finder_send(text, text, text, text, double precision, double precision, text) from public;
grant execute on function public.finder_view(text, text), public.finder_send(text, text, text, text, double precision, double precision, text) to anon, authenticated;
revoke all on function public.set_lost(uuid, boolean) from public, anon;
grant execute on function public.set_lost(uuid, boolean) to authenticated;
