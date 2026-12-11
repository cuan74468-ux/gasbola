-- Reuse the finalized match and remaining scheduled matches from the live substitution test.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK(status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='22000000-0000-4000-8000-000000000001';
GRANT EXECUTE ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $test$ DECLARE c uuid:='22000000-0000-4000-8000-000000000001'; r jsonb; f jsonb;
BEGIN
 r:=public.get_suspended_club_history(c,'fixtures',1,0);
 f:=r->'rows'->0;
 IF r->>'total' IS DISTINCT FROM '1' OR jsonb_array_length(r->'rows')<>1 OR f->>'competition_id' IS DISTINCT FROM '83000000-0000-4000-8000-000000000001' OR (f->>'home_score')::int+(f->>'away_score')::int IS DISTINCT FROM 3 OR f->>'finalized_at' IS NULL THEN RAISE EXCEPTION 'SUSPENDED_FINISHED_HISTORY: %',r; END IF;
 IF public.get_suspended_club_history(c,'fixtures',1,1)->'rows' IS DISTINCT FROM '[]'::jsonb OR gasbola_private.is_approved_member(c) THEN RAISE EXCEPTION 'SUSPENDED_HISTORY_PAGINATION_OR_WRITE_SCOPE'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000002","session_id":"92000000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $test$ BEGIN
 IF public.get_suspended_club_history('22000000-0000-4000-8000-000000000001','fixtures',10,0)->>'total' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'SUSPENDED_MEMBER_FINISHED_HISTORY'; END IF;
END $test$;
RESET ROLE;
SELECT 'SUSPENDED_EXISTING_FINISHED_FIXTURE_HISTORY_PASS';
