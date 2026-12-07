BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19500000-0000-4000-8000-000000000001','authenticated','authenticated','defaults-owner@example.invalid',false),
('19500000-0000-4000-8000-000000000002','authenticated','authenticated','defaults-member@example.invalid',false),
('19500000-0000-4000-8000-000000000003','authenticated','authenticated','defaults-other@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29500000-0000-4000-8000-000000000002','19500000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29500000-0000-4000-8000-000000000003','19500000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode,roster_capacity) VALUES
('39500000-0000-4000-8000-000000000001','Defaults host','FUTSAL','APPROVED','REGULAR','INVITE_ONLY',50),
('39500000-0000-4000-8000-000000000002','Other host','FUTSAL','APPROVED','REGULAR','CLOSED',30);
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
('49500000-0000-4000-8000-000000000001','39500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49500000-0000-4000-8000-000000000002','39500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
('49500000-0000-4000-8000-000000000003','39500000-0000-4000-8000-000000000002','19500000-0000-4000-8000-000000000003','OWNER','APPROVED');
INSERT INTO public.club_agendas(id,club_id,kind,starts_at,venue,capacity,waitlist_enabled,status) VALUES
('59500000-0000-4000-8000-000000000001','39500000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Test venue',10,true,'OPEN');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000001","session_id":"29500000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE a jsonb:='{"p_club":"39500000-0000-4000-8000-000000000001","p_request":"69500000-0000-4000-8000-000000000001","p_revision":0,"p_settings":{"rules":"Hadir tepat waktu","agendaCap":20,"waitlistEnabled":true,"playerFee":15000,"goalkeeperFee":0,"seasonCap":32,"teams":4,"duration":12,"cycleFee":50000,"gkFree":true}}';j jsonb;
BEGIN
 j:=public.matchday_recovery_reserve('save_canonical_club_defaults',a);
 IF j->>'status'<>'PENDING' THEN RAISE EXCEPTION 'DEFAULTS_RESERVATION';END IF;
 j:=public.matchday_recovery_execute('save_canonical_club_defaults',a);
 IF j->>'status'<>'COMMITTED' OR public.matchday_recovery_execute('save_canonical_club_defaults',a) IS DISTINCT FROM j THEN RAISE EXCEPTION 'DEFAULTS_REPLAY';END IF;
 IF public.get_canonical_club_defaults()->'clubs'->0->'settings' IS DISTINCT FROM a->'p_settings' THEN RAISE EXCEPTION 'DEFAULTS_READ';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_club_defaults',a||jsonb_build_object('p_request',gen_random_uuid(),'p_settings',(a->'p_settings')||'{"admission":"OPEN"}'));RAISE EXCEPTION 'ADMISSION_OVERWRITE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 j:=public.matchday_recovery_reserve('save_canonical_club_defaults',a||jsonb_build_object('p_request','69500000-0000-4000-8000-000000000002'));
 j:=public.matchday_recovery_execute('save_canonical_club_defaults',a||jsonb_build_object('p_request','69500000-0000-4000-8000-000000000002'));
 IF j->>'status'<>'FAILED' THEN RAISE EXCEPTION 'STALE_ACCEPTED';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000002","session_id":"29500000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 IF jsonb_array_length(public.get_canonical_club_defaults()->'clubs')<>1 THEN RAISE EXCEPTION 'MEMBER_READ';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_club_defaults','{"p_club":"39500000-0000-4000-8000-000000000001","p_request":"69500000-0000-4000-8000-000000000003","p_revision":1,"p_settings":{"rules":"Hadir tepat waktu","agendaCap":20,"waitlistEnabled":true,"playerFee":15000,"goalkeeperFee":0,"seasonCap":32,"teams":4,"duration":12,"cycleFee":50000,"gkFree":true}}');RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000003","session_id":"29500000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN IF jsonb_array_length(public.get_canonical_club_defaults()->'clubs')<>0 THEN RAISE EXCEPTION 'CROSS_CLUB_READ';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_club_defaults','{"p_club":"39500000-0000-4000-8000-000000000001","p_request":"69500000-0000-4000-8000-000000000004","p_revision":1,"p_settings":{"rules":"Hadir tepat waktu","agendaCap":20,"waitlistEnabled":true,"playerFee":15000,"goalkeeperFee":0,"seasonCap":32,"teams":4,"duration":12,"cycleFee":50000,"gkFree":true}}');RAISE EXCEPTION 'CROSS_CLUB_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.clubs WHERE id='39500000-0000-4000-8000-000000000001' AND admission_mode='INVITE_ONLY' AND roster_capacity=50 AND revision=1) OR NOT EXISTS(SELECT 1 FROM public.club_agendas WHERE id='59500000-0000-4000-8000-000000000001' AND capacity=10 AND revision=0) THEN RAISE EXCEPTION 'EXISTING_DATA_CHANGED';END IF;
 IF has_function_privilege('authenticated','gasbola_private.save_canonical_club_defaults(uuid,uuid,bigint,jsonb)','EXECUTE') OR has_function_privilege('anon','public.get_canonical_club_defaults()','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.canonical_club_defaults','SELECT') THEN RAISE EXCEPTION 'DEFAULTS_ACL';END IF;
END $$;
SELECT 'CANONICAL_CLUB_DEFAULTS_PASS' result;
ROLLBACK;
