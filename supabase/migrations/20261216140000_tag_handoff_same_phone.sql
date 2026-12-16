-- Tag hand-off fix (after 20261216130000_tag_handoff.sql).
-- Safari may be signed in with another account than the app on the home screen (e.g. an admin account in Safari,
-- a customer account in the app). Then a tag parked "for the Safari account" never reached the app.
-- Now a parked tag always also carries the phone's hash (network address + device details), and the app may take it
-- when it is for its account OR from the same phone. Still 10 minutes, once, and the activation code is still needed.
create or replace function public.tag_handoff_put(p_tag_code text, p_dev text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := upper(trim(coalesce(p_tag_code, ''))); v_uid uuid := auth.uid(); v_dev text := public.tag_handoff_dev(p_dev);
begin
  if v_code !~ '^[A-Z0-9]{8}$' or not exists (select 1 from public.tap_codes t where t.tag_code = v_code) then return 'unknown'; end if;
  if not public.tag_handoff_ok(v_code, v_uid) then return 'taken'; end if;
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

create or replace function public.tag_handoff_take(p_dev text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_dev text := public.tag_handoff_dev(p_dev); v_code text;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.tag_handoffs h where h.id = (
    select x.id from public.tag_handoffs x
     where x.created_at > now() - interval '10 minutes'
       and (x.user_id = v_uid or (v_dev is not null and x.dev_hash = v_dev))
     order by x.created_at desc limit 1)
  returning h.tag_code into v_code;
  if v_code is null or not public.tag_handoff_ok(v_code, v_uid) then return null; end if;
  return v_code;
end $$;
