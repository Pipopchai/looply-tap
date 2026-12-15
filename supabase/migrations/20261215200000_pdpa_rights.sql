-- PDPA: let people use their rights inside the app, without e-mailing us.
--   * my_data_export()      owner downloads everything we hold about them (right of access / portability, PDPA s.30-31)
--   * delete_my_account()   owner erases their account and data (right to erasure, s.33); their TAPs are released
--   * accept_terms(version) owner accepts an updated privacy policy / terms (consent record, s.19)
--   * finder_forget(tag, token)  an anonymous finder erases their own chat with an owner
-- plus clean-up jobs so nothing is kept longer than the privacy policy says.
-- Run once in the Supabase dashboard SQL editor (safe to run again).

-- ---------- 1. data export ----------
create or replace function public.my_data_export()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at,
        'email_confirmed_at', u.email_confirmed_at, 'last_sign_in_at', u.last_sign_in_at)
      from auth.users u where u.id = v_uid),
    'profile', (select to_jsonb(p) from public.user_profiles p where p.user_id = v_uid),
    'tags', coalesce((select jsonb_agg(jsonb_build_object('tag_code', g.tag_code, 'kind', g.kind, 'created_at', g.created_at) order by g.created_at)
      from public.tags g where g.owner_id = v_uid), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) - 'owner_id' order by i.created_at)
      from public.items i where i.owner_id = v_uid), '[]'::jsonb),
    'activated_codes', coalesce((select jsonb_agg(jsonb_build_object('tag_code', c.tag_code, 'activated_at', c.claimed_at) order by c.claimed_at)
      from public.tap_codes c where c.claimed_by = v_uid), '[]'::jsonb),
    'push_devices', coalesce((select jsonb_agg(jsonb_build_object('browser', s.ua, 'created_at', s.created_at, 'last_ok_at', s.last_ok_at) order by s.created_at)
      from public.push_subs s where s.user_id = v_uid), '[]'::jsonb),
    'finder_chats', coalesce((select jsonb_agg(jsonb_build_object('tag_code', t.tag_code, 'finder_name', t.finder_name,
        'created_at', t.created_at, 'last_at', t.last_at, 'blocked', t.blocked, 'closed_at', t.closed_at,
        'messages', coalesce((select jsonb_agg(jsonb_build_object('from', m.sender, 'body', m.body, 'has_photo', m.photo is not null,
            'lat', m.lat, 'lng', m.lng, 'at', m.created_at) order by m.id) from public.finder_messages m where m.thread_id = t.id), '[]'::jsonb))
      order by t.created_at) from public.finder_threads t where t.owner_id = v_uid), '[]'::jsonb),
    'voice_name_requests', coalesce((select jsonb_agg(jsonb_build_object('at', l.created_at) order by l.created_at)
      from public.loop_name_gen l where l.user_id = v_uid), '[]'::jsonb)
  );
end $$;
revoke all on function public.my_data_export() from public, anon;
grant execute on function public.my_data_export() to authenticated;

-- ---------- 2. account deletion ----------
-- The app first re-checks the password and removes the item photos from Storage (SQL may not delete Storage files),
-- then calls this. TAPs and activation codes are released so the same physical tags can be activated again.
create or replace function public.delete_my_account()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.finder_threads where owner_id = v_uid;          -- messages go with them (on delete cascade)
  delete from public.items where owner_id = v_uid;
  delete from public.tags where owner_id = v_uid;
  update public.tap_codes set claimed_by = null, claimed_at = null where claimed_by = v_uid;
  update public.tap_packs set claimed_by = null, claimed_at = null where claimed_by = v_uid;
  update public.tap_codes set written_by = null where written_by = v_uid;   -- staff accounts
  update public.tap_packs set created_by = null where created_by = v_uid;
  delete from public.push_subs where user_id = v_uid;
  delete from public.tap_attempts where user_id = v_uid;
  delete from public.loop_name_gen where user_id = v_uid;
  delete from public.user_profiles where user_id = v_uid;
  delete from auth.users where id = v_uid;                            -- sessions, identities and refresh tokens cascade
  return 'deleted';
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- 3. consent to an updated policy ----------
alter table public.user_profiles add column if not exists marketing_opt_in_at timestamptz;

create or replace function public.accept_terms(p_version text)
returns void language sql volatile security definer set search_path = '' as $$
  update public.user_profiles set terms_version = left(p_version, 40), terms_accepted_at = now()
  where user_id = auth.uid() and nullif(trim(coalesce(p_version, '')), '') is not null
$$;
revoke all on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- marketing consent can be given or withdrawn at any time; we keep when it last changed
create or replace function public.set_marketing(p_on boolean)
returns void language sql volatile security definer set search_path = '' as $$
  update public.user_profiles set marketing_opt_in = coalesce(p_on, false), marketing_opt_in_at = now() where user_id = auth.uid()
$$;
revoke all on function public.set_marketing(boolean) from public, anon;
grant execute on function public.set_marketing(boolean) to authenticated;
grant select (marketing_opt_in_at) on public.user_profiles to authenticated;

-- ---------- 4. anonymous finder erases their own chat ----------
create or replace function public.finder_forget(p_tag_code text, p_token text)
returns int language plpgsql volatile security definer set search_path = '' as $$
declare v_n int;
begin
  if coalesce(length(p_token), 0) < 32 then return 0; end if;
  delete from public.finder_threads
    where tag_code = upper(trim(coalesce(p_tag_code, ''))) and finder_hash = public.finder_hash(p_token);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.finder_forget(text, text) from public;
grant execute on function public.finder_forget(text, text) to anon, authenticated;

-- ---------- 5. retention clean-up (daily, 03:27) ----------
do $$
begin
  perform cron.unschedule('pdpa-cleanup') where exists (select 1 from cron.job where jobname = 'pdpa-cleanup');
  perform cron.schedule('pdpa-cleanup', '27 3 * * *', $c$
    delete from public.tap_attempts where at < now() - interval '1 day';
    delete from public.loop_name_gen where created_at < now() - interval '30 days';
    delete from public.push_subs where coalesce(last_ok_at, created_at) < now() - interval '180 days';
  $c$);
end $$;
