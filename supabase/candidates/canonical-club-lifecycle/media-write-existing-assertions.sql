-- Reuse the existing cover owner, member, outsider and object before final owner DELETE.
RESET ROLE;
DO $test$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND classid=20261210 AND objid=1801 AND objsubid=2 AND mode='ShareLock' AND granted) THEN RAISE EXCEPTION 'MEDIA_SHARED_GATE_NOT_HELD'; END IF;
 IF has_function_privilege('anon','gasbola_private.lifecycle_media_write_allowed(text)','EXECUTE') OR has_function_privilege('service_role','gasbola_private.lifecycle_media_write_allowed(text)','EXECUTE') THEN RAISE EXCEPTION 'MEDIA_FENCE_ACL'; END IF;
END $test$;
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK(status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='39700000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $test$ DECLARE k text:='cover/39700000-0000-4000-8000-000000000001/profile.webp'; j text:='jersey/39700000-0000-4000-8000-000000000001/primary.webp'; n integer;
BEGIN
 IF gasbola_private.lifecycle_media_write_allowed(k) OR gasbola_private.lifecycle_media_write_allowed(j) THEN RAISE EXCEPTION 'SUSPENDED_MEDIA_WRITE_ALLOWED'; END IF;
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES('gasbola-media',j,auth.uid()::text); RAISE EXCEPTION 'SUSPENDED_JERSEY_INSERT'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 UPDATE storage.objects SET metadata='{}' WHERE bucket_id='gasbola-media' AND name=k; GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'SUSPENDED_COVER_UPDATE'; END IF;
 DELETE FROM storage.objects WHERE bucket_id='gasbola-media' AND name=k; GET DIAGNOSTICS n=ROW_COUNT; IF n<>0 THEN RAISE EXCEPTION 'SUSPENDED_COVER_DELETE'; END IF;
END $test$;
RESET ROLE;
DO $test$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-media' AND name='cover/39700000-0000-4000-8000-000000000001/profile.webp' AND metadata->>'size'='101') THEN RAISE EXCEPTION 'MEDIA_HISTORY_CHANGED'; END IF;
END $test$;
UPDATE public.clubs SET status='APPROVED' WHERE id='39700000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $test$ BEGIN
 IF NOT gasbola_private.lifecycle_media_write_allowed('cover/39700000-0000-4000-8000-000000000001/profile.webp') OR NOT gasbola_private.lifecycle_media_write_allowed('jersey/39700000-0000-4000-8000-000000000001/primary.webp') OR gasbola_private.lifecycle_media_write_allowed('cover/39700000-0000-4000-8000-000000000002/profile.webp') OR gasbola_private.lifecycle_media_write_allowed(NULL) THEN RAISE EXCEPTION 'MEDIA_REACTIVATION_SCOPE'; END IF;
END $test$;
SELECT 'LIFECYCLE_MEDIA_METADATA_FENCE_PASS';
