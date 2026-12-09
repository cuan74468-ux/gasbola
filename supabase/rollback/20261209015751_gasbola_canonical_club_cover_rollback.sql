-- Disable cover access; preserve any existing object bytes for authorized recovery.
begin;
drop policy gasbola_cover_delete on storage.objects;
drop policy gasbola_cover_update on storage.objects;
drop policy gasbola_cover_insert on storage.objects;
alter policy gasbola_media_read on storage.objects using (bucket_id='gasbola-media' and (gasbola_private.legacy_media_read_allowed(name,metadata) or gasbola_private.jersey_object_allowed(name,false)));
alter policy gasbola_media_read_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or gasbola_private.legacy_media_read_allowed(name,metadata) or gasbola_private.jersey_object_allowed(name,false));
alter policy gasbola_media_insert_guard on storage.objects with check (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true)) else false end);
alter policy gasbola_media_update_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true)) else false end) with check (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true)) else false end);
alter policy gasbola_media_delete_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true)) else false end);
drop function gasbola_private.club_cover_object_allowed(text,boolean);
commit;
