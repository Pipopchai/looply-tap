-- น้องลูป calls customers by name: clips for names the app does not ship are made once by the
-- loop-name Edge Function and kept in a public bucket. A small log bounds how many it makes a day.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('loop-names', 'loop-names', true, 262144, array['audio/mpeg'])
on conflict (id) do nothing;

create table if not exists public.loop_name_gen (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists loop_name_gen_user_time on public.loop_name_gen (user_id, created_at);
create index if not exists loop_name_gen_time on public.loop_name_gen (created_at);
-- only the Edge Function (service role) reads or writes it
alter table public.loop_name_gen enable row level security;
revoke all on public.loop_name_gen from anon, authenticated;
