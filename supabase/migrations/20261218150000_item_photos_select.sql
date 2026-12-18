-- Item photos never reached the cloud: the app uploads with upsert, and Storage runs an
-- INSERT ... ON CONFLICT DO UPDATE ... RETURNING, which also needs a SELECT policy on
-- storage.objects. Without it every upload failed with "new row violates row-level
-- security policy", so other devices and the finder page only showed the category picture.
-- Reading the files by URL still works for everyone because the bucket is public.
drop policy if exists "item photos select own" on storage.objects;
create policy "item photos select own" on storage.objects for select to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);
