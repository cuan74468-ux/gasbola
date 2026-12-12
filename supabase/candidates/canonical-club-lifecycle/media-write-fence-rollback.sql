BEGIN;
SET LOCAL lock_timeout='5s';
DROP POLICY gasbola_lifecycle_media_insert ON storage.objects;
DROP POLICY gasbola_lifecycle_media_update ON storage.objects;
DROP POLICY gasbola_lifecycle_media_delete ON storage.objects;
DROP FUNCTION gasbola_private.lifecycle_media_write_allowed(text);
COMMIT;
