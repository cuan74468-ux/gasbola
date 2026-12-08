BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19500000-0000-4000-8000-000000000001','authenticated','authenticated','access-admin@example.invalid',false),('19500000-0000-4000-8000-000000000002','authenticated','authenticated','access-member@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29500000-0000-4000-8000-000000000002','19500000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19500000-0000-4000-8000-000000000001',true);
-- Historical expired grant fixture; no clock sleeps and no production data.
INSERT INTO gasbola_private.service_access_events(actor_id,target_id,request_id,action,valid_until,reason,created_at)
VALUES ('19500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000002','69500000-0000-4000-8000-000000000009','GRANT',now()-interval '1 day','Historical expired grant',now()-interval '2 days');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000002","session_id":"29500000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 IF public.get_service_access()->>'status' IS DISTINCT FROM 'EXPIRED' THEN RAISE EXCEPTION 'EXPIRED_STATUS';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000001","session_id":"29500000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE req uuid:='69500000-0000-4000-8000-000000000001'; expiry timestamptz:=now()+interval '30 days'; r jsonb; BEGIN
 IF public.get_service_access()->>'status'<>'PILOT' THEN RAISE EXCEPTION 'PILOT_STATUS';END IF;
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000002',gen_random_uuid(),'GRANT',now()-interval '1 day','Invalid past expiry');RAISE EXCEPTION 'PAST_EXPIRY_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000002',gen_random_uuid(),'GRANT',now()+interval '367 days','Invalid far expiry');RAISE EXCEPTION 'FAR_EXPIRY_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000099',gen_random_uuid(),'GRANT',expiry,'Missing target');RAISE EXCEPTION 'MISSING_TARGET_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.record_service_access('19500000-0000-4000-8000-000000000002',req,'GRANT',expiry,'Manual test access');
 IF r->>'paymentVerified'<>'false' OR r->>'enforcementEnabled'<>'false' OR public.record_service_access('19500000-0000-4000-8000-000000000002',req,'GRANT',expiry,'Manual test access') IS DISTINCT FROM r THEN RAISE EXCEPTION 'RECEIPT_CONTRACT';END IF;
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000002',req,'REVOKE',NULL,'Different request');RAISE EXCEPTION 'REQUEST_REUSE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 IF public.get_service_access()->>'status'<>'PILOT' THEN RAISE EXCEPTION 'CROSS_USER_STATUS';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000002","session_id":"29500000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 IF public.get_service_access()->>'status'<>'ACTIVE' THEN RAISE EXCEPTION 'ACTIVE_STATUS';END IF;
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000002',gen_random_uuid(),'GRANT',now()+interval '5 days','Self grant');RAISE EXCEPTION 'SELF_GRANT';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM count(*) FROM gasbola_private.service_access_events;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000001","session_id":"29500000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT public.record_service_access('19500000-0000-4000-8000-000000000002',gen_random_uuid(),'REVOKE',NULL,'Manual revoke test');
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000002","session_id":"29500000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN IF public.get_service_access()->>'status'<>'REVOKED' THEN RAISE EXCEPTION 'REVOKED_STATUS';END IF;END $$;
RESET ROLE;
-- Replay of the grant must not create another event; revoke remains latest.
DO $$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.service_access_events WHERE target_id='19500000-0000-4000-8000-000000000002')<>3 THEN RAISE EXCEPTION 'DUPLICATE_OR_MISSING_EVENTS';END IF;
 BEGIN UPDATE gasbola_private.service_access_events SET reason='Tampered reason' WHERE request_id='69500000-0000-4000-8000-000000000001';RAISE EXCEPTION 'UPDATE_ALLOWED';EXCEPTION WHEN SQLSTATE '55000' THEN NULL;END;
 BEGIN DELETE FROM gasbola_private.service_access_events WHERE request_id='69500000-0000-4000-8000-000000000001';RAISE EXCEPTION 'DELETE_ALLOWED';EXCEPTION WHEN SQLSTATE '55000' THEN NULL;END;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_service_access();RAISE EXCEPTION 'ANON_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
DO $$ BEGIN
 BEGIN PERFORM public.record_service_access('19500000-0000-4000-8000-000000000002',gen_random_uuid(),'REVOKE',NULL,'Anonymous revoke');RAISE EXCEPTION 'ANON_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
ROLLBACK;
