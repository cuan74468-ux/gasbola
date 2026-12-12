-- Same existing cover owner and object, after reactivation.
SET LOCAL ROLE authenticated;
DO $test$ DECLARE k text:='cover/39700000-0000-4000-8000-000000000001/profile.webp'; j text:='jersey/39700000-0000-4000-8000-000000000001/primary.webp'; op text; n integer;
BEGIN
 FOREACH op IN ARRAY ARRAY['object.list','storage.object.list_v2','storage.object.get_authenticated','object.get_authenticated_info','object.head_authenticated_info'] LOOP
  PERFORM set_config('storage.operation',op,true);
  IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-media' AND name=k) THEN RAISE EXCEPTION 'AUTH_STORAGE_READ_REGRESSION: %',op; END IF;
 END LOOP;
 FOREACH op IN ARRAY ARRAY['storage.object.sign','storage.object.sign_many','storage.object.sign_upload_url','storage.object.get_signed','storage.object.upload_signed','storage.render.image_sign','storage.object.copy','storage.object.move','storage.s3.object.get','storage.tus.upload.create','unknown',''] LOOP
  PERFORM set_config('storage.operation',op,true);
  IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-media' AND name=k) THEN RAISE EXCEPTION 'UNAPPROVED_STORAGE_READ: %',op; END IF;
  BEGIN INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES('gasbola-media',j,auth.uid()::text); RAISE EXCEPTION 'UNAPPROVED_STORAGE_INSERT: %',op; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE storage.objects SET metadata='{}' WHERE bucket_id='gasbola-media' AND name=k;
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'UNAPPROVED_STORAGE_UPDATE: %',op; END IF;
  DELETE FROM storage.objects WHERE bucket_id='gasbola-media' AND name=k;
  GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'UNAPPROVED_STORAGE_DELETE: %',op; END IF;
 END LOOP;
 PERFORM set_config('storage.operation','storage.object.upload',true);
 INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES('gasbola-media',j,auth.uid()::text);
 PERFORM set_config('storage.operation','storage.object.upload_update',true);
 UPDATE storage.objects SET metadata='{"mimetype":"image/webp","size":101}' WHERE bucket_id='gasbola-media' AND name=k;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'AUTH_STORAGE_UPDATE_REGRESSION'; END IF;
 PERFORM set_config('storage.operation','storage.object.delete_many',true);
 DELETE FROM storage.objects WHERE bucket_id='gasbola-media' AND name=j;
 GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'AUTH_STORAGE_DELETE_REGRESSION'; END IF;
END $test$;
RESET ROLE;
DO $test$ BEGIN
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_storage_operation_%' AND permissive='RESTRICTIVE')<>4 THEN RAISE EXCEPTION 'STORAGE_OPERATION_POLICY_MISSING'; END IF;
END $test$;
SELECT 'LIFECYCLE_STORAGE_OPERATION_SCOPE_PASS';
