BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19600000-0000-4000-8000-000000000001','authenticated','authenticated','build-owner@example.invalid',false),('19600000-0000-4000-8000-000000000002','authenticated','authenticated','build-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode,public_showcase) VALUES ('39600000-0000-4000-8000-000000000001','Build test','FUTSAL','PENDING','REGULAR','CLOSED',false);
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49600000-0000-4000-8000-000000000001','39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001','OWNER','PENDING');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $test$ DECLARE c uuid:='39600000-0000-4000-8000-000000000001';d jsonb:='{"payment":"UNDECIDED","offers":[{"category":"SPONSOR","title":"Rencana sponsor","price":25000}]}';r jsonb; BEGIN
 r:=public.get_club_business_draft(c);IF r->>'revision'<>'0' THEN RAISE EXCEPTION 'BUILD_INITIAL';END IF;
 r:=public.save_club_business_draft(c,0,d);IF r->>'revision'<>'1' OR r->'draft' IS DISTINCT FROM d OR r->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'BUILD_SAVE';END IF;
 IF public.get_club_business_draft(c)->'draft' IS DISTINCT FROM d THEN RAISE EXCEPTION 'BUILD_READ';END IF;
 BEGIN PERFORM public.save_club_business_draft(c,0,d);RAISE EXCEPTION 'BUILD_STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
END $test$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $test$ BEGIN
 BEGIN PERFORM public.get_club_business_draft('39600000-0000-4000-8000-000000000001');RAISE EXCEPTION 'BUILD_OUTSIDE_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_club_business_draft('39600000-0000-4000-8000-000000000001',1,'{"payment":"UNDECIDED","offers":[]}');RAISE EXCEPTION 'BUILD_OUTSIDE_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $test$;
RESET ROLE;
DO $test$ BEGIN IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id='39600000-0000-4000-8000-000000000001' AND status='PENDING' AND admission_mode='CLOSED' AND NOT public_showcase) THEN RAISE EXCEPTION 'BUILD_STATE_CHANGED';END IF;END $test$;
ROLLBACK;
SELECT 'CANONICAL_BUILD_DRAFT_PASS';
