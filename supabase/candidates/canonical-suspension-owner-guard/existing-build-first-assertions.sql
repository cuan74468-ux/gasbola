-- Append inside existing build-first test, immediately before its final ROLLBACK.
-- No new clubs, accounts or fixture data; status constraint and existing row changes roll back.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='26100000-0000-4000-8000-000000000001';
SELECT pg_temp.actor('16100000-0000-4000-8000-000000000001'::uuid);
DO $test$
DECLARE new_club uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); actor uuid:='16100000-0000-4000-8000-000000000001'; 
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id='26100000-0000-4000-8000-000000000001' AND status='SUSPENDED') THEN RAISE EXCEPTION 'EXISTING_TEST_CLUB_MISSING'; END IF;
 BEGIN
  PERFORM gasbola_private.request_club(new_club,req,'Second club','FUTSAL','City','Arena',5,'','#175b37','#ffffff');
  RAISE EXCEPTION 'SUSPENDED_OWNER_BYPASS';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN
  IF SQLERRM IS DISTINCT FROM 'REQUEST_EXISTS' THEN RAISE; END IF;
 END;
 IF EXISTS(SELECT 1 FROM public.clubs WHERE id=new_club) OR EXISTS(SELECT 1 FROM gasbola_private.identity_requests WHERE actor_id=actor AND request_id=req) THEN RAISE EXCEPTION 'DENIED_REQUEST_PERSISTED'; END IF;
END $test$;
SELECT 'SUSPENDED_OWNER_GUARD_PASS';
