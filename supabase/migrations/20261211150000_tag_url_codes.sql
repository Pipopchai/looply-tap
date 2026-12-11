-- Tag URL codes: every physical tag carries https://<tap domain>/t/<tag_code>.
-- tag_code is public (it is written on the chip); the activation code (tap_codes.code) stays secret on the card.

alter table public.tap_codes
  add column if not exists tag_code text unique
    check (tag_code is null or tag_code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'),
  add column if not exists written_at timestamptz,
  add column if not exists locked boolean not null default false,
  add column if not exists written_by uuid references auth.users(id);

alter table public.tags
  add column if not exists tag_code text unique;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_profiles p where p.user_id = auth.uid() and p.role = 'admin')
$$;

create or replace function public.gen_code(n int)
returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, n)
$$;

-- Staff: get the next code pair to write. Reuses a pair that was created but never written.
create or replace function public.admin_next_tag(p_batch text)
returns table (tag_code text, code text)
language plpgsql volatile security definer set search_path = '' as $$
declare v_tag text; v_code text; i int := 0;
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select t.tag_code, t.code into v_tag, v_code from public.tap_codes t
    where t.batch = p_batch and t.tag_code is not null and t.written_at is null and t.claimed_by is null
    order by t.created_at limit 1;
  if v_tag is null then
    loop
      i := i + 1;
      v_tag := public.gen_code(8);
      v_code := public.gen_code(4) || '-' || public.gen_code(4);
      begin
        insert into public.tap_codes (code, tag_code, batch) values (v_code, v_tag, p_batch);
        exit;
      exception when unique_violation then
        if i > 5 then raise; end if;
      end;
    end loop;
  end if;
  return query select v_tag, v_code;
end $$;

create or replace function public.admin_mark_written(p_tag_code text, p_locked boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.tap_codes set written_at = now(), locked = p_locked, written_by = auth.uid()
    where tag_code = upper(p_tag_code);
  if not found then raise exception 'tag_unknown' using errcode = 'P0001'; end if;
end $$;

create or replace function public.admin_batch(p_batch text)
returns table (tag_code text, code text, written_at timestamptz, locked boolean, claimed boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select t.tag_code, t.code, t.written_at, t.locked, t.claimed_by is not null
    from public.tap_codes t where t.batch = p_batch and t.written_at is not null order by t.written_at;
end $$;

-- Anyone (signed in or not) who opens /t/<tag_code>: what state is this tag in?
-- Returns only a status and, for the owner, their item id. Never returns the activation code or owner identity.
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
    return query select 'mine'::text, v_item; return;
  end if;
  return query select 'owned'::text, null::uuid;
end $$;

-- claim_tap now optionally checks that the activation code belongs to the tag that was tapped.
drop function if exists public.claim_tap(text);
create or replace function public.claim_tap(p_code text, p_tag_code text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_tag_code text := nullif(upper(trim(coalesce(p_tag_code, ''))), '');
  v_uid uuid := auth.uid();
  v_row public.tap_codes%rowtype;
  v_tag uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_row from public.tap_codes where code = v_code for update;
  if not found then raise exception 'code_invalid' using errcode = 'P0001'; end if;
  if v_row.claimed_by is not null then raise exception 'code_used' using errcode = 'P0001'; end if;
  if v_tag_code is not null and v_row.tag_code is distinct from v_tag_code then
    raise exception 'code_mismatch' using errcode = 'P0001';
  end if;
  update public.tap_codes set claimed_by = v_uid, claimed_at = now() where code = v_code;
  insert into public.tags (owner_id, tag_uid, kind, tag_code) values (v_uid, v_code, 'code', v_row.tag_code)
    returning id into v_tag;
  return v_tag;
end $$;

revoke all on function public.is_admin(), public.gen_code(int) from public, anon, authenticated;
revoke all on function public.admin_next_tag(text), public.admin_mark_written(text, boolean), public.admin_batch(text) from public, anon;
grant execute on function public.admin_next_tag(text), public.admin_mark_written(text, boolean), public.admin_batch(text) to authenticated;
revoke all on function public.claim_tap(text, text) from public, anon;
grant execute on function public.claim_tap(text, text) to authenticated;
grant execute on function public.resolve_tag(text) to anon, authenticated;
