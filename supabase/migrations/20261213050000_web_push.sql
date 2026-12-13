-- Web Push: reminders arrive even when the app or browser is closed.
-- 1) push_subs: one row per device that allowed notifications (owned by the signed-in user).
-- 2) items.pushed_at: when the server last sent a push for this item, so each reminder is sent once.
-- 3) Every minute pg_cron calls the push-due Edge Function, which sends due reminders.
--    The call carries a random key kept in Vault; the function checks it with push_cron_ok().
-- 4) The VAPID key pair is created by push-due itself and kept in Vault; the app reads only the public key (GET push-due).

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  ua text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
drop policy if exists push_subs_own_select on public.push_subs;
create policy push_subs_own_select on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists push_subs_own_insert on public.push_subs;
create policy push_subs_own_insert on public.push_subs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists push_subs_own_update on public.push_subs;
create policy push_subs_own_update on public.push_subs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists push_subs_own_delete on public.push_subs;
create policy push_subs_own_delete on public.push_subs for delete to authenticated using (user_id = auth.uid());

alter table public.items add column if not exists pushed_at timestamptz;
create index if not exists items_due on public.items (next_at) where mode = 'on';

-- Random key for the cron call, kept in Vault (created once).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_cron_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'push_cron_key', 'push-due cron key');
  end if;
end $$;

create or replace function public.push_cron_ok(k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'push_cron_key' and decrypted_secret = k);
$$;
revoke all on function public.push_cron_ok(text) from public, anon, authenticated;
grant execute on function public.push_cron_ok(text) to service_role;

-- VAPID keys: push-due makes them once on first run and keeps them in Vault (never leave the server).
create or replace function public.push_vapid_get() returns table (pub text, priv text)
language sql stable security definer set search_path = '' as $$
  select (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_public'),
         (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_private');
$$;
create or replace function public.push_vapid_set(p_pub text, p_priv text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from vault.secrets where name = 'push_vapid_private') then return; end if;
  perform vault.create_secret(p_pub, 'push_vapid_public', 'Web Push public key');
  perform vault.create_secret(p_priv, 'push_vapid_private', 'Web Push private key');
end $$;
revoke all on function public.push_vapid_get() from public, anon, authenticated;
revoke all on function public.push_vapid_set(text, text) from public, anon, authenticated;
grant execute on function public.push_vapid_get() to service_role;
grant execute on function public.push_vapid_set(text, text) to service_role;

-- Every minute: ask push-due to send what is due.
select cron.schedule('loop-push-due', '* * * * *', $cron$
  select net.http_post(
    url := 'https://qieeongrnphwksqfnfbc.supabase.co/functions/v1/push-due',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$cron$);
