-- Item photos: keep the customer's own photo for an item across devices.
-- Run once in the Supabase dashboard SQL editor.
alter table public.items add column if not exists photo_url text;

insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', true)
on conflict (id) do nothing;

drop policy if exists "item photos insert own" on storage.objects;
create policy "item photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "item photos update own" on storage.objects;
create policy "item photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "item photos delete own" on storage.objects;
create policy "item photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);
