-- Sign-in hand-off for the app installed on the home screen (iPhone).
-- Signing in with LINE opens the LINE app, and LINE sends the person back to Safari, not to the installed app,
-- which keeps its own separate storage. The page that receives the sign-in (Safari) parks the session's
-- refresh token here under a long random one-time key that only the installed app knows; the installed app
-- picks it up once and the row is deleted. Rows live at most 5 minutes.
create table if not exists public.auth_handoffs (
  id text primary key check (char_length(id) between 32 and 100),
  user_id uuid not null references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now()
);
alter table public.auth_handoffs enable row level security;
-- no policies: only the two functions below touch this table
revoke all on public.auth_handoffs from public, anon, authenticated;

create or replace function public.handoff_put(p_id text, p_token text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_id is null or char_length(p_id) not between 32 and 100 or coalesce(p_token, '') = '' then
    raise exception 'bad request' using errcode = '22023';
  end if;
  delete from public.auth_handoffs where created_at < now() - interval '5 minutes';
  insert into public.auth_handoffs (id, user_id, refresh_token) values (p_id, v_uid, p_token)
  on conflict (id) do nothing;
end $$;

create or replace function public.handoff_take(p_id text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v_token text;
begin
  delete from public.auth_handoffs
   where id = p_id and created_at > now() - interval '5 minutes'
  returning refresh_token into v_token;
  return v_token;
end $$;

revoke all on function public.handoff_put(text, text) from public, anon;
grant execute on function public.handoff_put(text, text) to authenticated;
revoke all on function public.handoff_take(text) from public;
grant execute on function public.handoff_take(text) to anon, authenticated;
