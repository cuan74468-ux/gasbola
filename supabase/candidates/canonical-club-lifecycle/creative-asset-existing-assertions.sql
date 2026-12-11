-- Append to existing Creative Studio quota regression before its final ROLLBACK.
-- Existing club project 2 and personal project 1 have reserved assets.
DO $test$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND classid=20261210 AND objid=1801 AND objsubid=2 AND mode='ShareLock' AND granted) THEN RAISE EXCEPTION 'CREATIVE_SHARED_GATE_NOT_HELD'; END IF;
END $test$;
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK(status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='39900000-0000-4000-8000-000000000001';
DO $test$
DECLARE p uuid:='59910000-0000-4000-8000-000000000002'; personal uuid:='59910000-0000-4000-8000-000000000001'; a uuid:='69910000-0000-4000-8000-000000000201'; pa uuid:='69910000-0000-4000-8000-000000000101'; digest text;
BEGIN
 SELECT md5(jsonb_agg(to_jsonb(s) ORDER BY s.id)::text) INTO digest FROM gasbola_private.creative_assets s WHERE s.project_id=p;
 IF digest IS NULL THEN RAISE EXCEPTION 'EXISTING_CREATIVE_ASSET_MISSING'; END IF;
 BEGIN UPDATE gasbola_private.creative_assets SET retired=true WHERE project_id=p AND id=a; RAISE EXCEPTION 'SUSPENDED_ASSET_UPDATE_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN DELETE FROM gasbola_private.creative_assets WHERE project_id=p AND id=a; RAISE EXCEPTION 'SUSPENDED_ASSET_DELETE_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN INSERT INTO gasbola_private.creative_assets SELECT * FROM gasbola_private.creative_assets WHERE project_id=p AND id=a; RAISE EXCEPTION 'SUSPENDED_ASSET_INSERT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN UPDATE gasbola_private.creative_assets SET project_id=personal WHERE project_id=p AND id=a; RAISE EXCEPTION 'SUSPENDED_ASSET_MOVE_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 BEGIN UPDATE gasbola_private.creative_assets SET project_id=p WHERE project_id=personal AND id=pa; RAISE EXCEPTION 'SUSPENDED_ASSET_MOVE_IN_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
 IF digest IS DISTINCT FROM (SELECT md5(jsonb_agg(to_jsonb(s) ORDER BY s.id)::text) FROM gasbola_private.creative_assets s WHERE s.project_id=p) THEN RAISE EXCEPTION 'SUSPENDED_ASSET_HISTORY_CHANGED'; END IF;
 UPDATE gasbola_private.creative_assets SET retired=retired WHERE project_id=personal AND id=pa;
 IF NOT FOUND THEN RAISE EXCEPTION 'PERSONAL_ASSET_UNAVAILABLE'; END IF;
END $test$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000001","session_id":"29900000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $test$ BEGIN
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('gasbola-creative','59910000-0000-4000-8000-000000000002/69910000-0000-4000-8000-000000000201.png',auth.uid()::text,'{"size":100,"mimetype":"image/png"}'); RAISE EXCEPTION 'SUSPENDED_STORAGE_UPLOAD_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF jsonb_array_length(public.creative_project_command(NULL,NULL,'LIST',NULL,NULL,NULL,NULL)->'projects')<>4 THEN RAISE EXCEPTION 'PERSONAL_STUDIO_BLOCKED'; END IF;
END $test$;
RESET ROLE;
SELECT 'SUSPENDED_DERIVED_CREATIVE_ASSET_FENCE_PASS';
