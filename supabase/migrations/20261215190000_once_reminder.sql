-- One-off reminder ("เตือนครั้งเดียว"): the owner taps their own tag outside reminder time and picks
-- "in 1 hour", "in 2 hours" or a time. Kept apart from the regular reminder (remind_at / next_at are not touched).
-- push-due sends it once (once_pushed_at), the app clears once_at when the tag is tapped after that time.
-- Owners write it like the other item fields (items_update_own policy). Safe to run twice.
alter table public.items add column if not exists once_at timestamptz;
alter table public.items add column if not exists once_pushed_at timestamptz;
create index if not exists items_once_due on public.items (once_at) where once_at is not null and once_pushed_at is null;
