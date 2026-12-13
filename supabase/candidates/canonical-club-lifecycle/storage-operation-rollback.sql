BEGIN;
SET LOCAL lock_timeout='5s';
DROP POLICY gasbola_lifecycle_storage_operation_select ON storage.objects;
DROP POLICY gasbola_lifecycle_storage_operation_insert ON storage.objects;
DROP POLICY gasbola_lifecycle_storage_operation_update ON storage.objects;
DROP POLICY gasbola_lifecycle_storage_operation_delete ON storage.objects;
COMMIT;
