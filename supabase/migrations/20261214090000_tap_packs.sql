-- One activation code per package (เลขเปิดใช้งาน, hidden inside the envelope).
-- A 3-pack: 3 tags, each with its own tag number (tag_code, written on the chip), sharing ONE activation code.
-- Tapping a tag never registers it: the first account that enters the package's code gets the whole package.
-- After that, the other tags of that package only need a tap (no code again).
-- Old single codes (tap_codes.code with no package) keep working as packages of one.

create table if not exists public.tap_packs (
  code text primary key check (code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  size smallint not null check (size between 1 and 10),
  batch text,
  claimed_by uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.tap_packs enable row level security;   -- no policies: reached only through the functions below
revoke all on public.tap_packs from anon, authenticated;

alter table public.tap_codes add column if not exists pack_code text references public.tap_packs(code);
create index if not exists tap_codes_pack_idx on public.tap_codes (pack_code);

-- wrong codes per account, to stop guessing (5 an hour)
create table if not exists public.tap_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists tap_attempts_user_idx on public.tap_attempts (user_id, at);
alter table public.tap_attempts enable row level security;
revoke all on public.tap_attempts from anon, authenticated;

-- a fresh XXXX-XXXX not used as any package code or tag row code
create or replace function public.new_act_code()
returns text language plpgsql volatile set search_path = '' as $$
declare v text; i int := 0;
begin
  loop
    i := i + 1;
    v := public.gen_code(4) || '-' || public.gen_code(4);
    exit when not exists (select 1 from public.tap_packs where code = v) and not exists (select 1 from public.tap_codes where code = v);
    if i > 20 then raise exception 'code_space'; end if;
  end loop;
  return v;
end $$;

-- Staff: the next tag to write. Fills the newest open package of this batch (p_size tags each), or opens a new one.
-- Returns the tag number, the package's activation code, and the tag's place in its package.
drop function if exists public.admin_next_tag(text);
create or replace function public.admin_next_tag(p_batch text, p_size int default 1)
returns table (tag_code text, code text, pack_no int, pack_size int)
language plpgsql volatile security definer set search_path = '' as $$
declare v_pack public.tap_packs%rowtype; v_tag text; v_written int; i int := 0;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_size not between 1 and 10 then raise exception 'bad_size' using errcode = 'P0001'; end if;
  -- newest package of this batch with the same size that is not full yet
  select p.* into v_pack from public.tap_packs p
    where p.batch = p_batch and p.size = p_size and p.claimed_by is null
      and (select count(*) from public.tap_codes t where t.pack_code = p.code and t.written_at is not null) < p.size
    order by p.created_at desc limit 1;
  if not found then
    insert into public.tap_packs (code, size, batch, created_by) values (public.new_act_code(), p_size, p_batch, auth.uid())
      returning * into v_pack;
  end if;
  -- reuse a tag of this package that was handed out but never written
  select t.tag_code into v_tag from public.tap_codes t
    where t.pack_code = v_pack.code and t.written_at is null order by t.created_at limit 1;
  if v_tag is null then
    loop
      i := i + 1;
      v_tag := public.gen_code(8);
      begin
        insert into public.tap_codes (code, tag_code, batch, pack_code) values (public.new_act_code(), v_tag, p_batch, v_pack.code);
        exit;
      exception when unique_violation then
        if i > 5 then raise; end if;
      end;
    end loop;
  end if;
  select count(*) into v_written from public.tap_codes t where t.pack_code = v_pack.code and t.written_at is not null;
  return query select v_tag, v_pack.code, v_written + 1, v_pack.size::int;
end $$;

-- Staff: the batch, showing each tag's package code (old single tags show their own code).
drop function if exists public.admin_batch(text);
create or replace function public.admin_batch(p_batch text)
returns table (tag_code text, code text, written_at timestamptz, locked boolean, claimed boolean, pack_size int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select t.tag_code, coalesce(t.pack_code, t.code), t.written_at, t.locked, t.claimed_by is not null, coalesce(p.size, 1)::int
    from public.tap_codes t left join public.tap_packs p on p.code = t.pack_code
    where t.batch = p_batch and t.written_at is not null order by t.written_at;
end $$;

-- Check (p_claim false) or use (p_claim true) an activation code for the tag that was tapped (p_tag_code, may be null).
-- status: ok | invalid | used | mismatch | need_tap (a package of several: tap the tag first) | need_code | too_many
-- A tag of a package this account already opened needs no code.
create or replace function public.activate_tap(p_code text, p_tag_code text default null, p_claim boolean default true)
returns table (status text, tag_id uuid)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_tc text := nullif(upper(trim(coalesce(p_tag_code, ''))), '');
  v_pack public.tap_packs%rowtype;
  v_row public.tap_codes%rowtype;
  v_tag uuid;
  v_fail text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  if v_tc is not null then
    select * into v_row from public.tap_codes t where t.tag_code = v_tc for update;
    -- one of my own package's tags: no code needed
    if found and v_row.claimed_by = v_uid and (v_code = '' or v_code = coalesce(v_row.pack_code, v_row.code)) then
      if exists (select 1 from public.tags g where g.tag_code = v_tc) then return query select 'used'::text, null::uuid; return; end if;
      if p_claim then
        insert into public.tags (owner_id, tag_uid, kind, tag_code) values (v_uid, v_row.code, 'code', v_tc) returning id into v_tag;
      end if;
      return query select 'ok'::text, v_tag; return;
    end if;
  end if;
  if v_code = '' then return query select 'need_code'::text, null::uuid; return; end if;

  delete from public.tap_attempts a where a.user_id = v_uid and a.at < now() - interval '1 day';
  if (select count(*) from public.tap_attempts a where a.user_id = v_uid and a.at > now() - interval '1 hour') >= 5 then
    return query select 'too_many'::text, null::uuid; return;
  end if;

  select * into v_pack from public.tap_packs p where p.code = v_code for update;
  if found then
    if v_pack.claimed_by is not null and v_pack.claimed_by <> v_uid then v_fail := 'used';
    elsif v_tc is not null then
      if v_row.tag_code is null or v_row.pack_code is distinct from v_code then v_fail := 'mismatch'; end if;
    else
      -- no tag tapped: only a package with one tag left to use can pick it
      if (select count(*) from public.tap_codes t where t.pack_code = v_code and t.written_at is not null
            and not exists (select 1 from public.tags g where g.tag_code = t.tag_code)) > 1 then
        return query select 'need_tap'::text, null::uuid; return;
      end if;
      select * into v_row from public.tap_codes t where t.pack_code = v_code and t.written_at is not null
        and not exists (select 1 from public.tags g where g.tag_code = t.tag_code) limit 1;
      if not found then v_fail := 'used'; end if;
    end if;
    if v_fail is null and exists (select 1 from public.tags g where g.tag_code = v_row.tag_code) then v_fail := 'used'; end if;
    if v_fail is null then
      if p_claim then
        update public.tap_packs set claimed_by = v_uid, claimed_at = coalesce(claimed_at, now()) where code = v_code;
        update public.tap_codes set claimed_by = v_uid, claimed_at = coalesce(claimed_at, now()) where pack_code = v_code and claimed_by is null;
        insert into public.tags (owner_id, tag_uid, kind, tag_code) values (v_uid, v_row.code, 'code', v_row.tag_code) returning id into v_tag;
      end if;
      return query select 'ok'::text, v_tag; return;
    end if;
  else
    -- old single codes
    select * into v_row from public.tap_codes t where t.code = v_code and t.pack_code is null for update;
    if not found then v_fail := 'invalid';
    elsif v_row.claimed_by is not null then v_fail := 'used';
    elsif v_tc is not null and v_row.tag_code is distinct from v_tc then v_fail := 'mismatch';
    else
      if p_claim then
        update public.tap_codes set claimed_by = v_uid, claimed_at = now() where code = v_code;
        insert into public.tags (owner_id, tag_uid, kind, tag_code) values (v_uid, v_code, 'code', v_row.tag_code) returning id into v_tag;
      end if;
      return query select 'ok'::text, v_tag; return;
    end if;
  end if;

  insert into public.tap_attempts (user_id) values (v_uid);
  return query select v_fail, null::uuid;
end $$;

-- the app's code check while typing (no claim). Same rules and the same 5-an-hour limit.
drop function if exists public.check_tap(text);
create or replace function public.check_tap(p_code text, p_tag_code text default null)
returns text language sql volatile security definer set search_path = '' as $$
  select a.status from public.activate_tap(p_code, p_tag_code, false) a
$$;

-- claiming now goes through activate_tap only (it records wrong codes; an exception would undo that)
drop function if exists public.claim_tap(text, text);

-- /t/<tag_code>: 'ready' = a tag of a package this account opened, not used for an item yet.
create or replace function public.resolve_tag(p_tag_code text)
returns table (status text, item_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare v_code text := upper(trim(coalesce(p_tag_code, ''))); v_claimed uuid; v_item uuid;
begin
  select t.claimed_by into v_claimed from public.tap_codes t where t.tag_code = v_code;
  if not found then return query select 'unknown'::text, null::uuid; return; end if;
  if v_claimed is null then return query select 'unclaimed'::text, null::uuid; return; end if;
  if v_claimed = auth.uid() then
    select i.id into v_item from public.items i join public.tags g on g.id = i.tag_id
      where g.tag_code = v_code and i.owner_id = v_claimed limit 1;
    if v_item is null then return query select 'ready'::text, null::uuid; return; end if;
    return query select 'mine'::text, v_item; return;
  end if;
  return query select 'owned'::text, null::uuid;
end $$;

revoke all on function public.new_act_code() from public, anon, authenticated;
revoke all on function public.admin_next_tag(text, int), public.admin_batch(text) from public, anon;
grant execute on function public.admin_next_tag(text, int), public.admin_batch(text) to authenticated;
revoke all on function public.activate_tap(text, text, boolean), public.check_tap(text, text) from public, anon;
grant execute on function public.activate_tap(text, text, boolean), public.check_tap(text, text) to authenticated;
grant execute on function public.resolve_tag(text) to anon, authenticated;
