-- Appended to existing finance transaction before its final rollback; no new fixtures.
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',public_showcase=false,admission_mode='CLOSED' WHERE id='39200000-0000-4000-8000-000000000001';
GRANT EXECUTE ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_my_suspended_clubs(integer,integer),gasbola_private.list_my_suspended_clubs(integer,integer) TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000001","session_id":"29200000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $test$ DECLARE c uuid:='39200000-0000-4000-8000-000000000001'; r jsonb;
BEGIN
 r:=public.list_my_suspended_clubs(1,0);
 IF r->>'total' IS DISTINCT FROM '1' OR r->'rows'->0->>'id' IS DISTINCT FROM c::text OR r->'rows'->0->>'role' IS DISTINCT FROM 'OWNER' OR r->>'readOnly' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'OWNER_SUSPENDED_DISCOVERY'; END IF;
 IF public.list_my_suspended_clubs(1,1)->'rows' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'DISCOVERY_PAGINATION'; END IF;
 r:=public.get_suspended_club_history(c,'dues',50,0);
 IF r->>'status' IS DISTINCT FROM 'SUSPENDED' OR r->>'readOnly' IS DISTINCT FROM 'true' OR r->>'financeScope' IS DISTINCT FROM 'CLUB' OR r->>'total' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'SUSPENDED_OWNER_DUES'; END IF;
 r:=public.get_suspended_club_history(c,'cash',1,0);
 IF r->>'total' IS DISTINCT FROM '5' OR jsonb_array_length(r->'rows')<>1 THEN RAISE EXCEPTION 'SUSPENDED_OWNER_CASH_PAGINATION'; END IF;
 IF gasbola_private.is_approved_member(c) THEN RAISE EXCEPTION 'SUSPENDED_WRITE_SCOPE_WIDENED'; END IF;
 BEGIN PERFORM public.get_suspended_club_history(c,'unknown',50,0); RAISE EXCEPTION 'UNKNOWN_SECTION_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.get_suspended_club_history(c,'cash',51,0); RAISE EXCEPTION 'LIMIT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $test$;
SELECT set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000002","session_id":"29200000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $test$ DECLARE c uuid:='39200000-0000-4000-8000-000000000001'; r jsonb;
BEGIN
 r:=public.list_my_suspended_clubs(50,0);
 IF r->>'total' IS DISTINCT FROM '1' OR r->'rows'->0->>'id' IS DISTINCT FROM c::text OR r->'rows'->0->>'role' IS DISTINCT FROM 'MEMBER' THEN RAISE EXCEPTION 'MEMBER_SUSPENDED_DISCOVERY'; END IF;
 r:=public.get_suspended_club_history(c,'dues',50,0);
 IF r->>'financeScope' IS DISTINCT FROM 'SELF' OR r->>'total' IS DISTINCT FROM '1' OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'rows') x WHERE x->>'player_id' IS DISTINCT FROM '59200000-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'SUSPENDED_MEMBER_DUES_SCOPE'; END IF;
 r:=public.get_suspended_club_history(c,'cash',50,0);
 IF r->>'total' IS DISTINCT FROM '3' OR EXISTS(SELECT 1 FROM jsonb_array_elements(r->'rows') x WHERE x->>'due_id' IS NULL) THEN RAISE EXCEPTION 'SUSPENDED_MEMBER_CASH_SCOPE'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','19200000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19200000-0000-4000-8000-000000000003","session_id":"29200000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $test$ BEGIN
 IF public.list_my_suspended_clubs(50,0)->>'total' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'CROSS_CLUB_DISCOVERY'; END IF;
 BEGIN PERFORM public.list_my_suspended_clubs(51,0); RAISE EXCEPTION 'DISCOVERY_LIMIT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.get_suspended_club_history('39200000-0000-4000-8000-000000000001','cash',50,0); RAISE EXCEPTION 'CROSS_CLUB_HISTORY_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.get_suspended_club_history('39200000-0000-4000-8000-000000000002','overview',50,0); RAISE EXCEPTION 'ACTIVE_CLUB_HISTORY_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;
SELECT 'SUSPENDED_CLUB_EXISTING_FINANCE_SCOPE_PASS';
SELECT 'SUSPENDED_MEMBER_DISCOVERY_PASS';
