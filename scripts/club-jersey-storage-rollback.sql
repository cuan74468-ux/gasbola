-- Emergency rollback: disable originalJerseyAssets in preview-config.js first.
-- Jersey assets remain private in storage; no data deletion.
begin;
drop policy gasbola_jersey_insert on storage.objects;
drop policy gasbola_jersey_update on storage.objects;
drop policy gasbola_jersey_delete on storage.objects;
alter policy gasbola_media_read on storage.objects using (bucket_id='gasbola-media' and gasbola_private.legacy_media_read_allowed(name,metadata));
alter policy gasbola_media_read_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or gasbola_private.legacy_media_read_allowed(name,metadata));
alter policy gasbola_media_insert_guard on storage.objects with check (bucket_id is distinct from 'gasbola-media');
alter policy gasbola_media_update_guard on storage.objects using (bucket_id is distinct from 'gasbola-media') with check (bucket_id is distinct from 'gasbola-media');
alter policy gasbola_media_delete_guard on storage.objects using (bucket_id is distinct from 'gasbola-media');
drop function gasbola_private.jersey_object_allowed(text,boolean);
commit;
