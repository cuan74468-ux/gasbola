BEGIN;
INSERT INTO auth.users(id,aud,role,email) VALUES
 ('12100000-0000-4000-8000-000000000001','authenticated','authenticated','recovery-owner@example.invalid'),
 ('12100000-0000-4000-8000-000000000002','authenticated','authenticated','recovery-other@example.invalid');
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('22100000-0000-4000-8000-000000000001','12100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('22100000-0000-4000-8000-000000000002','12100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('22100000-0000-4000-8000-000000000003','12100000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status) VALUES ('32100000-0000-4000-8000-000000000001','Recovery Club','FUTSAL','APPROVED');
INSERT INTO public.club_memberships(club_id,user_id,role,status) VALUES ('32100000-0000-4000-8000-000000000001','12100000-0000-4000-8000-000000000001','OWNER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"12100000-0000-4000-8000-000000000001","session_id":"22100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $body$
DECLARE req uuid:=gen_random_uuid(); cancelled uuid:=gen_random_uuid(); bad uuid:=gen_random_uuid();
 rpc text:='create_club_internal_game_atomic';
 args jsonb:=jsonb_build_object('p_request',req,'p_club','32100000-0000-4000-8000-000000000001','p_starts_at',((now() AT TIME ZONE 'Asia/Jakarta')::date+2+time '18:00') AT TIME ZONE 'Asia/Jakarta','p_venue','Private arena','p_capacity',20,'p_goalkeeper_capacity',null,'p_waitlist_enabled',true,'p_player_fee',0,'p_goalkeeper_fee',0,'p_teams',2,'p_duration',20,'p_count',1,'p_format','FRIENDLY','p_legs',1,'p_preparation',null);
 a jsonb; result jsonb;
BEGIN
 IF public.matchday_recovery_inspect(NULL)->>'status'<>'NONE' THEN RAISE EXCEPTION 'INITIAL_STATE'; END IF;
 IF public.matchday_recovery_reserve(rpc,args)->>'status'<>'PENDING' THEN RAISE EXCEPTION 'RESERVE'; END IF;
 a:=args||jsonb_build_object('p_request',cancelled);
 IF public.matchday_recovery_reserve(rpc,a)->>'requestId'<>req::text THEN RAISE EXCEPTION 'CONCURRENT_RESERVATION'; END IF;
 -- Same Google account, different session.
 PERFORM set_config('request.jwt.claims','{"sub":"12100000-0000-4000-8000-000000000001","session_id":"22100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 result:=public.matchday_recovery_inspect(NULL);
 IF result->>'requestId'<>req::text OR result->>'status'<>'PENDING' OR result::text LIKE '%Private arena%' THEN RAISE EXCEPTION 'CROSS_DEVICE_OR_LEAK'; END IF;
 BEGIN PERFORM public.matchday_recovery_execute(rpc,args||'{"p_count":2}');RAISE EXCEPTION 'CONFLICT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF; END;
 IF public.matchday_recovery_execute(rpc,args)->>'status'<>'COMMITTED' OR public.matchday_recovery_cancel(req)->>'status'<>'COMMITTED' OR public.matchday_recovery_execute(rpc,args)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'COMMIT_OR_REPLAY'; END IF;
 IF public.matchday_recovery_reserve(rpc,a)->>'status'<>'PENDING' OR public.matchday_recovery_cancel(cancelled)->>'status'<>'CANCELLED' OR public.matchday_recovery_execute(rpc,a)->>'status'<>'CANCELLED' THEN RAISE EXCEPTION 'FENCE_FAILED'; END IF;
 a:=args||jsonb_build_object('p_request',bad,'p_count',2);
 PERFORM public.matchday_recovery_reserve(rpc,a);
 IF public.matchday_recovery_execute(rpc,a)->>'status'<>'FAILED' THEN RAISE EXCEPTION 'FAILURE_NOT_RECORDED'; END IF;
 -- All three statically typed routes must work, not just agenda creation.
 a:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_agenda',req,'p_expected_revision',1,'p_venue','Updated arena');
 IF public.matchday_recovery_reserve('edit_club_internal_game_atomic',a)->>'status'<>'PENDING' OR public.matchday_recovery_execute('edit_club_internal_game_atomic',a)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'EDIT_DISPATCH'; END IF;
 a:=jsonb_build_object('p_club','32100000-0000-4000-8000-000000000001','p_request',gen_random_uuid(),'p_name','Synthetic league','p_start',(now() AT TIME ZONE 'Asia/Jakarta')::date+2,'p_end',(now() AT TIME ZONE 'Asia/Jakarta')::date+7,'p_capacity',20,'p_open',false,'p_reg_start',null,'p_reg_end',null,'p_gk',null,'p_teams',2,'p_duration',20,'p_count',1,'p_format','FRIENDLY','p_legs',1,'p_days',jsonb_build_array(jsonb_build_object('date',(now() AT TIME ZONE 'Asia/Jakarta')::date+2,'time','18:00')),'p_venue','Arena','p_preparation',null);
 IF public.matchday_recovery_reserve('create_club_season_atomic',a)->>'status'<>'PENDING' OR public.matchday_recovery_execute('create_club_season_atomic',a)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'SEASON_DISPATCH'; END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('manage_club_finance',args);RAISE EXCEPTION 'FINANCE_ROUTE_ACCEPTED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.matchday_recovery_reserve(rpc,args||'{"extra":true}');RAISE EXCEPTION 'EXTRA_ARG_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 -- Additional roster and attendance routes, including omitted optional values.
 a:=jsonb_build_object('p_club','32100000-0000-4000-8000-000000000001','p_request',gen_random_uuid(),'p_player',gen_random_uuid(),'p_action','ADD','p_expected_revision',-1,'p_name','Synthetic player','p_position','FW');
 IF public.matchday_recovery_reserve('manage_club_manual_roster',a)->>'status'<>'PENDING' OR public.matchday_recovery_execute('manage_club_manual_roster',a)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'ROSTER_DISPATCH'; END IF;
 a:=jsonb_build_object('p_club','32100000-0000-4000-8000-000000000001','p_request',gen_random_uuid(),'p_agenda',req,'p_player',a->>'p_player','p_status','PRESENT','p_expected_revision',-1,'p_reason','Synthetic attendance');
 IF public.matchday_recovery_reserve('set_agenda_attendance',a)->>'status'<>'PENDING' OR public.matchday_recovery_execute('set_agenda_attendance',a)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'ATTENDANCE_DISPATCH'; END IF;
 a:=jsonb_build_object('p_request',gen_random_uuid(),'p_revision',-1,'p_name','Recovery Owner','p_city','Test','p_position','FW');
 IF public.matchday_recovery_reserve('save_my_profile',a)->>'status'<>'PENDING' OR public.matchday_recovery_execute('save_my_profile',a)->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'PROFILE_DISPATCH'; END IF;
 PERFORM set_config('request.jwt.claim.sub','12100000-0000-4000-8000-000000000002',true);
 PERFORM set_config('request.jwt.claims','{"sub":"12100000-0000-4000-8000-000000000002","session_id":"22100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
 IF public.matchday_recovery_inspect(req)->>'status'<>'NONE' OR public.matchday_recovery_cancel(req)->>'status'<>'NONE' THEN RAISE EXCEPTION 'CROSS_ACTOR'; END IF;
 BEGIN PERFORM public.matchday_recovery_reserve(rpc,args);RAISE EXCEPTION 'CROSS_CLUB_RESERVE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $body$;
RESET ROLE;
DO $body$ BEGIN
 IF (SELECT count(*) FROM public.club_agendas)<>1 OR (SELECT count(*) FROM gasbola_private.matchday_recovery_journal WHERE status='COMMITTED')<>6 OR (SELECT count(*) FROM gasbola_private.matchday_recovery_journal WHERE status='CANCELLED')<>1 OR (SELECT count(*) FROM gasbola_private.matchday_recovery_journal WHERE status='FAILED')<>1 OR (SELECT count(*) FROM gasbola_private.attendance_requests)<>9 OR (SELECT count(*) FROM gasbola_private.identity_requests)<>1 OR (SELECT count(*) FROM public.club_seasons)<>1 OR NOT EXISTS(SELECT 1 FROM public.club_agendas WHERE venue='Updated arena' AND revision=3) THEN RAISE EXCEPTION 'RECOVERY_INVARIANT agendas=% journal=% attendance_receipts=% identity_receipts=% seasons=% agenda_revisions=%',(SELECT count(*) FROM public.club_agendas),(SELECT jsonb_object_agg(status,n) FROM (SELECT status,count(*) n FROM gasbola_private.matchday_recovery_journal GROUP BY status) x),(SELECT count(*) FROM gasbola_private.attendance_requests),(SELECT count(*) FROM gasbola_private.identity_requests),(SELECT count(*) FROM public.club_seasons),(SELECT jsonb_agg(revision) FROM public.club_agendas); END IF;
 IF has_function_privilege('anon','public.matchday_recovery_inspect(uuid)','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.matchday_recovery_journal','SELECT') OR has_function_privilege('authenticated','public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid)','EXECUTE') THEN RAISE EXCEPTION 'UNSAFE_GRANT'; END IF;
END $body$;
ROLLBACK;
SELECT 'MATCHDAY_SERVER_RECOVERY_PASS' AS result;
