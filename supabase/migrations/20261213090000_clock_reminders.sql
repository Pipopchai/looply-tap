-- Clock reminders: "remind me at 16:45 on weekdays", with nags until the tag is tapped.
-- items:
--   remind_at   'HH:MM' local time (null = the older countdown reminder, every remind_every_min minutes)
--   remind_days bitmask of days, bit 0 = Sunday … bit 6 = Saturday (127 = every day, 62 = Mon–Fri)
--   remind_tz   the owner's time zone
--   nag_step    0 = waiting for the time; 1 = first reminder sent; 2.. = nags sent
--   missed_at   when the last nag passed without a tap
-- user_profiles:
--   nag_count / nag_gap   how many more times to remind after the first one, and how many minutes apart
--   remind_presets        the owner's own preset chips (label + time), null = the app's defaults
--   streak_*              days in a row without forgetting, kept by a trigger on items

alter table public.items add column if not exists remind_at text;
alter table public.items add column if not exists remind_days smallint not null default 127;
alter table public.items add column if not exists remind_tz text not null default 'Asia/Bangkok';
alter table public.items add column if not exists nag_step smallint not null default 0;
alter table public.items add column if not exists missed_at timestamptz;
alter table public.items drop constraint if exists items_remind_at_chk;
alter table public.items add constraint items_remind_at_chk check (remind_at is null or remind_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.items drop constraint if exists items_remind_days_chk;
alter table public.items add constraint items_remind_days_chk check (remind_days between 0 and 127);
alter table public.items drop constraint if exists items_nag_step_chk;
alter table public.items add constraint items_nag_step_chk check (nag_step between 0 and 10);

-- push-due also looks at done clock items (they wake up again on the next day)
drop index if exists public.items_due;
create index if not exists items_due on public.items (next_at) where mode = 'on' or (mode = 'done' and remind_at is not null);

alter table public.user_profiles add column if not exists nag_count smallint not null default 2;
alter table public.user_profiles add column if not exists nag_gap smallint not null default 10;
alter table public.user_profiles add column if not exists remind_presets jsonb;
alter table public.user_profiles add column if not exists streak_count integer not null default 0;
alter table public.user_profiles add column if not exists streak_best integer not null default 0;
alter table public.user_profiles add column if not exists streak_last date;
alter table public.user_profiles drop constraint if exists user_profiles_nag_chk;
alter table public.user_profiles add constraint user_profiles_nag_chk check (nag_count between 0 and 5 and nag_gap between 5 and 60);
alter table public.user_profiles drop constraint if exists user_profiles_presets_chk;
alter table public.user_profiles add constraint user_profiles_presets_chk check (remind_presets is null or (jsonb_typeof(remind_presets) = 'array' and jsonb_array_length(remind_presets) <= 6 and length(remind_presets::text) <= 1000));

grant select (nag_count, nag_gap, remind_presets, streak_count, streak_best, streak_last) on public.user_profiles to authenticated;
grant update (nag_count, nag_gap, remind_presets) on public.user_profiles to authenticated;

-- Streak: taking a clock item (on -> done) counts today once; a missed reminder starts again from 0.
-- Works the same whether the app or a notification button changed the item.
create or replace function public.items_streak() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d date := (now() at time zone coalesce(new.remind_tz, 'Asia/Bangkok'))::date;
begin
  if new.remind_at is null then return new; end if;
  if new.missed_at is not null and new.missed_at is distinct from old.missed_at then
    update public.user_profiles set streak_count = 0, streak_last = d where user_id = new.owner_id;
  elsif new.mode = 'done' and old.mode = 'on' then
    update public.user_profiles
       set streak_count = case when streak_last = d then streak_count else streak_count + 1 end,
           streak_best = greatest(streak_best, case when streak_last = d then streak_count else streak_count + 1 end),
           streak_last = d
     where user_id = new.owner_id;
  end if;
  return new;
end $$;
revoke all on function public.items_streak() from public, anon, authenticated;
drop trigger if exists items_streak on public.items;
create trigger items_streak after update of mode, missed_at on public.items
  for each row execute function public.items_streak();
