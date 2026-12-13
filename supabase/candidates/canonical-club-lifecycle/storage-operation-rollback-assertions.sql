DO $test$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_storage_operation_%') THEN RAISE EXCEPTION 'STORAGE_OPERATION_ROLLBACK_FAILED'; END IF;
END $test$;
SET LOCAL ROLE authenticated;
