-- Lost mode ("แจ้งของหาย"): the owner marks an item lost. Whoever taps its tag then sees that the owner is
-- looking for it right now, and the owner gets a push each time someone taps it (at most every 10 minutes).
-- A normal tag (not lost) shows a calm "this item has an owner" page. Tapping the tag yourself, or
-- "ได้ของคืนแล้ว" in the chat (finder_clear), turns lost mode off again.
-- Needs 20261215150000_finder_chat.sql first. Safe to run twice.

alter table public.items add column if not exists lost_at timestamptz;          -- set while the owner is looking for it
alter table public.items add column if not exists lost_seen_at timestamptz;     -- last time someone tapped it while lost
alter table public.items add column if not exists lost_pushed_at timestamptz;   -- last "someone tapped it" push

-- Owner: turn lost mode on or off for one of their items. Returns the new lost_at (null = off).
create or replace function public.set_lost(p_item uuid, p_on boolean)
returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare v_at timestamptz;
begin
  update public.items set lost_at = case when p_on then coalesce(lost_at, now()) end,
    lost_seen_at = case when p_on then lost_seen_at end, lost_pushed_at = case when p_on then lost_pushed_at end
    where id = p_item and owner_id = auth.uid() returning lost_at into v_at;
  return v_at;
end $$;

-- Finder page: also says whether the owner is looking for it, and notes the tap for the owner's push.
create or replace function public.finder_view(p_tag_code text, p_token text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_tc text := upper(trim(coalesce(p_tag_code, ''))); v_item public.items%rowtype; v_th public.finder_threads%rowtype;
begin
  select i.* into v_item from public.items i join public.tags g on g.id = i.tag_id
    where g.tag_code = v_tc limit 1;
  if not found then return jsonb_build_object('status', 'unknown'); end if;
  if v_item.lost_at is not null and v_item.owner_id is distinct from auth.uid() then
    update public.items set lost_seen_at = now() where id = v_item.id;
  end if;
  if coalesce(length(p_token), 0) >= 32 then
    select * into v_th from public.finder_threads t where t.tag_code = v_tc and t.finder_hash = public.finder_hash(p_token);
    if found then update public.finder_threads set finder_seen_at = now() where id = v_th.id; end if;
  end if;
  return jsonb_build_object('status', 'owned', 'name', v_item.name, 'cat', v_item.category, 'message', v_item.message,
    'phone', v_item.finder_phone, 'lost', v_item.lost_at is not null,
    'chat', case when v_th.id is null then null else jsonb_build_object('blocked', v_th.blocked, 'closed', v_th.closed_at is not null,
      'name', v_th.finder_name, 'msgs', case when v_th.closed_at is null then public.finder_msgs(v_th.id) else '[]'::jsonb end) end);
end $$;

-- Owner got it back: wipe the chats (as before) and end lost mode.
create or replace function public.finder_clear(p_tag_code text)
returns int language plpgsql volatile security definer set search_path = '' as $$
declare v_n int; v_tc text := upper(trim(coalesce(p_tag_code, '')));
begin
  delete from public.finder_messages m using public.finder_threads t
    where m.thread_id = t.id and t.owner_id = auth.uid() and t.tag_code = v_tc and t.closed_at is null;
  update public.finder_threads set closed_at = now(), finder_name = null
    where owner_id = auth.uid() and tag_code = v_tc and closed_at is null;
  get diagnostics v_n = row_count;
  update public.items i set lost_at = null, lost_seen_at = null, lost_pushed_at = null
    from public.tags g where g.id = i.tag_id and g.tag_code = v_tc and i.owner_id = auth.uid() and i.lost_at is not null;
  return v_n;
end $$;

-- push-due (service role): lost items someone tapped since the last push (at most one push per item per 10 minutes).
create or replace function public.lost_to_push()
returns table (item_id uuid, owner_id uuid, item_name text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.owner_id, i.name from public.items i
  where i.lost_at is not null and i.lost_seen_at is not null and i.lost_seen_at > coalesce(i.lost_pushed_at, '-infinity')
    and (i.lost_pushed_at is null or i.lost_pushed_at < now() - interval '10 minutes')
  limit 200
$$;
create or replace function public.lost_mark_pushed(p_items uuid[])
returns void language sql volatile security definer set search_path = '' as $$
  update public.items set lost_pushed_at = now() where id = any(p_items)
$$;

revoke all on function public.set_lost(uuid, boolean) from public, anon;
grant execute on function public.set_lost(uuid, boolean) to authenticated;
revoke all on function public.finder_view(text, text) from public;
grant execute on function public.finder_view(text, text) to anon, authenticated;
revoke all on function public.finder_clear(text) from public, anon;
grant execute on function public.finder_clear(text) to authenticated;
revoke all on function public.lost_to_push(), public.lost_mark_pushed(uuid[]) from public, anon, authenticated;
grant execute on function public.lost_to_push(), public.lost_mark_pushed(uuid[]) to service_role;
