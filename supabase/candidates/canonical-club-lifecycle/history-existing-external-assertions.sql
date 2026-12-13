-- Appended to existing external-match journal transaction; all writes rolled back.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK(status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='22000000-0000-4000-8000-000000000001';
GRANT EXECUTE ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','12000000-0000-4000-8000-000000000001','session_id',md5('journal-ci-session:12000000-0000-4000-8000-000000000001')::uuid,'is_anonymous',false)::text,true);
DO $test$ DECLARE c uuid:='22000000-0000-4000-8000-000000000001'; r jsonb; e jsonb;
BEGIN
 r:=public.get_suspended_club_history(c,'external',1,0);e:=r->'rows'->0;
 IF r->>'total' IS DISTINCT FROM '1' OR r->>'readOnly' IS DISTINCT FROM 'true' OR e->>'agenda_id' IS DISTINCT FROM '52000000-0000-4000-8000-000000000001' OR e->>'score_for' IS DISTINCT FROM '3' OR e->>'score_against' IS DISTINCT FROM '0' OR e->>'opponent_name' IS DISTINCT FROM 'Synthetic opponent' OR e->>'starts_at' IS NULL THEN RAISE EXCEPTION 'SUSPENDED_EXTERNAL_HISTORY_MISMATCH: %',r; END IF;
 IF public.get_suspended_club_history(c,'external',1,1)->'rows' IS DISTINCT FROM '[]'::jsonb OR gasbola_private.is_approved_member(c) THEN RAISE EXCEPTION 'SUSPENDED_EXTERNAL_SCOPE'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','12000000-0000-4000-8000-000000000002','session_id',md5('journal-ci-session:12000000-0000-4000-8000-000000000002')::uuid,'is_anonymous',false)::text,true);
DO $test$ BEGIN
 IF public.get_suspended_club_history('22000000-0000-4000-8000-000000000001','external',10,0)->>'total' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'SUSPENDED_EXTERNAL_MEMBER_MISSING'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub','12000000-0000-4000-8000-000000000003','session_id',md5('journal-ci-session:12000000-0000-4000-8000-000000000003')::uuid,'is_anonymous',false)::text,true);
DO $test$ BEGIN
 BEGIN PERFORM public.get_suspended_club_history('22000000-0000-4000-8000-000000000001','external',10,0);RAISE EXCEPTION 'SUSPENDED_EXTERNAL_GUEST_LEAK'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;
SELECT 'SUSPENDED_EXISTING_EXTERNAL_MATCH_HISTORY_PASS';
