-- Staff tag writer: list every tag of every batch, not only the batch name typed on this phone.
-- Before this, the list (and the CSV) only showed the batch whose name was saved in the browser.
-- iPhone keeps that name apart for Safari and the Home Screen app, and clears it after days unused,
-- so the list looked empty although every tag was still in the database.
-- Also returns tags that were handed out but never marked "written" (pending), so staff can confirm them.
-- p_batch null or '' = all batches.
create or replace function public.admin_tags(p_batch text default null)
returns table (batch text, tag_code text, code text, pack_size int, written_at timestamptz, created_at timestamptz,
               locked boolean, claimed boolean, pending boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_batch text := nullif(trim(coalesce(p_batch, '')), '');
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query select t.batch, t.tag_code, coalesce(t.pack_code, t.code), coalesce(p.size, 1)::int, t.written_at, t.created_at,
      t.locked, t.claimed_by is not null or p.claimed_by is not null, t.written_at is null
    from public.tap_codes t left join public.tap_packs p on p.code = t.pack_code
    where t.tag_code is not null
      and (v_batch is null or t.batch = v_batch)
      and (t.written_at is not null or t.pack_code is not null)   -- skip very old unwritten test codes
    order by coalesce(t.written_at, t.created_at) desc;
end $$;

revoke all on function public.admin_tags(text) from public, anon;
grant execute on function public.admin_tags(text) to authenticated;
