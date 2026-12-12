-- After the existing fixture reactivates its club and deletes its gallery item.
DO $test$ BEGIN
 IF (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname='aa_lifecycle_write_fence')<>39
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE NOT tgisinternal AND tgname='aa_lifecycle_creative_asset_fence')
 OR EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_media_%')
 OR to_regprocedure('gasbola_private.lifecycle_media_write_allowed(text)') IS NOT NULL
 OR to_regprocedure('public.list_my_suspended_clubs(integer,integer)') IS NOT NULL
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.creative_actor(uuid,boolean)'::regprocedure) IS DISTINCT FROM '0cb33c9af2f86d4ba1a4b6434c8caea1'
 THEN RAISE EXCEPTION 'CUMULATIVE_LIFECYCLE_PARTIAL_ROLLBACK_FAILED'; END IF;
END $test$;
SELECT 'CUMULATIVE_LIFECYCLE_PARTIAL_ROLLBACK_PASS';
