-- Sign-up details: name, mobile number, consent to terms/privacy (PDPA), optional marketing consent.
alter table public.user_profiles
  add column if not exists full_name text check (full_name is null or char_length(full_name) between 2 and 120),
  add column if not exists phone text check (phone is null or phone ~ '^0[0-9]{8,9}$'),
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists marketing_opt_in boolean not null default false;

grant select (full_name, phone, terms_version, terms_accepted_at, marketing_opt_in) on public.user_profiles to authenticated;
grant update (full_name, phone, marketing_opt_in) on public.user_profiles to authenticated;

create or replace function looply_private.handle_new_auth_user_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_phone text := nullif(pg_catalog.regexp_replace(coalesce(m ->> 'phone', ''), '[^0-9]', '', 'g'), '');
  v_name text := nullif(pg_catalog.left(pg_catalog.btrim(m ->> 'full_name'), 120), '');
begin
  if v_phone is not null and v_phone !~ '^0[0-9]{8,9}$' then v_phone := null; end if;
  if v_name is not null and char_length(v_name) < 2 then v_name := null; end if;
  insert into public.user_profiles
    (user_id, display_name, full_name, phone, terms_version, terms_accepted_at, marketing_opt_in, role, password_setup_completed)
  values (
    new.id,
    nullif(pg_catalog.left(pg_catalog.btrim(m ->> 'display_name'), 80), ''),
    v_name,
    v_phone,
    nullif(m ->> 'terms_version', ''),
    case when nullif(m ->> 'terms_version', '') is not null then now() end,
    coalesce((m ->> 'marketing_opt_in')::boolean, false),
    'user',
    (coalesce(new.encrypted_password, '') <> '')
  )
  on conflict (user_id) do nothing;
  return new;
end $$;
