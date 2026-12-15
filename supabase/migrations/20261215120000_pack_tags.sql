-- Phones without NFC: after typing the package's activation code, the customer picks which tag of the package
-- (the tag number printed on each sticker) to use, instead of tapping it.
-- Only shows a package's tag numbers to someone who knows its code, and only while the package is not
-- someone else's. Wrong codes count toward the same 5-an-hour limit as activate_tap.
-- status: ok | invalid | used | too_many
create or replace function public.pack_tags(p_code text)
returns table (status text, tag_code text, used boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_code text := upper(trim(coalesce(p_code, ''))); v_pack public.tap_packs%rowtype;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.tap_attempts a where a.user_id = v_uid and a.at > now() - interval '1 hour') >= 5 then
    return query select 'too_many'::text, null::text, null::boolean; return;
  end if;
  select * into v_pack from public.tap_packs p where p.code = v_code;
  if not found then
    insert into public.tap_attempts (user_id) values (v_uid);
    return query select 'invalid'::text, null::text, null::boolean; return;
  end if;
  if v_pack.claimed_by is not null and v_pack.claimed_by <> v_uid then
    insert into public.tap_attempts (user_id) values (v_uid);
    return query select 'used'::text, null::text, null::boolean; return;
  end if;
  return query select 'ok'::text, t.tag_code, exists (select 1 from public.tags g where g.tag_code = t.tag_code)
    from public.tap_codes t where t.pack_code = v_code and t.written_at is not null order by t.written_at;
end $$;

revoke all on function public.pack_tags(text) from public, anon;
grant execute on function public.pack_tags(text) to authenticated;
