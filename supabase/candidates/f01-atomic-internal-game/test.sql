-- Isolated empty PostgreSQL/Supabase fixture only; apply existing migrations and candidate first.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.clubs) OR EXISTS(SELECT 1 FROM auth.users) THEN
  RAISE EXCEPTION 'TEST_TARGET_NOT_EMPTY';
 END IF;
END $$;
INSERT INTO auth.users(id,aud,role,email) VALUES
 ('12000000-0000-4000-8000-000000000001','authenticated','authenticated','atomic-owner@example.invalid'),
 ('12000000-0000-4000-8000-000000000002','authenticated','authenticated','atomic-member@example.invalid'),
 ('12000000-0000-4000-8000-000000000003','authenticated','authenticated','atomic-admin@example.invalid');
INSERT INTO public.clubs(id,name,sport,status) VALUES
 ('22000000-0000-4000-8000-000000000001','Atomic A','FUTSAL','APPROVED'),
 ('22000000-0000-4000-8000-000000000002','Atomic B','FUTSAL','APPROVED');
INSERT INTO public.club_memberships(club_id,user_id,role,status) VALUES
 ('22000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001','OWNER','APPROVED'),
 ('22000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
 ('22000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003','MATCH_ADMIN','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
 c uuid:='22000000-0000-4000-8000-000000000001';
 b uuid:='22000000-0000-4000-8000-000000000002';
 req uuid:='52000000-0000-4000-8000-000000000001';
 bad uuid:='52000000-0000-4000-8000-000000000002';
 adm uuid:='52000000-0000-4000-8000-000000000003';
 t timestamptz:=((now() AT TIME ZONE 'Asia/Jakarta')::date+1+time '18:00') AT TIME ZONE 'Asia/Jakarta';
 prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"}]}';
 result jsonb;
BEGIN
 result:=public.create_club_internal_game_atomic(req,t,'Arena',20,NULL,true,0,0,2,20,1,'FRIENDLY',1,prep,c);
 IF result->>'agenda_id' IS DISTINCT FROM req::text OR result->>'revision' IS DISTINCT FROM '1'
 OR result->>'teams' IS DISTINCT FROM '2' OR result->'preparation' IS DISTINCT FROM prep THEN
  RAISE EXCEPTION 'ATOMIC_RESULT_MISMATCH';
 END IF;
 IF public.create_club_internal_game_atomic(req,t,'Arena',20,NULL,true,0,0,2,20,1,'FRIENDLY',1,prep,c)
 IS DISTINCT FROM result THEN RAISE EXCEPTION 'REPLAY_MISMATCH'; END IF;
 BEGIN
  PERFORM public.create_club_internal_game_atomic(req,t,'Arena',20,NULL,true,0,0,2,21,1,'FRIENDLY',1,prep,c);
  RAISE EXCEPTION 'CONFLICT_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM public.create_club_internal_game_atomic(bad,t,'Arena',20,NULL,true,0,0,2,20,2,'FRIENDLY',1,prep,c);
  RAISE EXCEPTION 'INVALID_PLAN_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'FORMAT_INVALID' THEN RAISE; END IF;
 END;
 BEGIN
  PERFORM public.create_club_internal_game_atomic(gen_random_uuid(),t,'Arena',20,NULL,true,0,0,2,20,1,'FRIENDLY',1,prep,b);
  RAISE EXCEPTION 'CROSS_TENANT_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 PERFORM set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
 BEGIN
  PERFORM public.create_club_internal_game_atomic(gen_random_uuid(),t,'Arena',20,NULL,true,0,0,2,20,1,'FRIENDLY',1,prep,c);
  RAISE EXCEPTION 'MEMBER_WRITE_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 PERFORM set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
 PERFORM public.create_club_internal_game_atomic(adm,t,'Arena',20,NULL,true,0,0,2,20,1,'FRIENDLY',1,prep,c);
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.club_agendas)<>2 OR
    (SELECT count(*) FROM gasbola_private.attendance_requests)<>6 OR
    EXISTS(SELECT 1 FROM public.club_agendas WHERE id='52000000-0000-4000-8000-000000000002') OR
    EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE request_id='52000000-0000-4000-8000-000000000002') OR
    EXISTS(SELECT 1 FROM public.club_agendas WHERE plan_teams IS DISTINCT FROM 2 OR revision IS DISTINCT FROM 1) THEN
  RAISE EXCEPTION 'ATOMIC_DATABASE_INVARIANT_FAILED';
 END IF;
 IF has_function_privilege('anon','public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid)','EXECUTE') THEN
  RAISE EXCEPTION 'ANON_EXECUTE_GRANTED';
 END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE c uuid:='22000000-0000-4000-8000-000000000001'; b uuid:='22000000-0000-4000-8000-000000000002';
 req uuid:='62000000-0000-4000-8000-000000000001'; bad uuid:='62000000-0000-4000-8000-000000000002';
 adm uuid:='62000000-0000-4000-8000-000000000003';
 d date:=(now() AT TIME ZONE 'Asia/Jakarta')::date+1;
 days jsonb:=jsonb_build_array(jsonb_build_object('date',d,'time','18:00'));
 prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"}]}';
 result jsonb;
BEGIN
 result:=public.create_club_season_atomic(c,req,'Liga',d,d+7,20,true,d,d+3,2,2,20,1,'FRIENDLY',1,days,'Arena',prep);
 IF result->>'season_id' IS DISTINCT FROM req::text OR result->>'revision' IS DISTINCT FROM '1'
 OR result->'days' IS DISTINCT FROM days OR result->'preparation' IS DISTINCT FROM prep THEN RAISE EXCEPTION 'SEASON_RESULT_MISMATCH'; END IF;
 IF public.create_club_season_atomic(c,req,'Liga',d,d+7,20,true,d,d+3,2,2,20,1,'FRIENDLY',1,days,'Arena',prep)
 IS DISTINCT FROM result THEN RAISE EXCEPTION 'SEASON_REPLAY_MISMATCH'; END IF;
 BEGIN
  PERFORM public.create_club_season_atomic(c,req,'Liga',d,d+7,20,true,d,d+3,2,2,21,1,'FRIENDLY',1,days,'Arena',prep);
  RAISE EXCEPTION 'CONFLICT_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.create_club_season_atomic(c,bad,'Invalid',d,d+7,20,false,NULL,NULL,NULL,2,20,2,'FRIENDLY',1,days,'Arena',prep);
  RAISE EXCEPTION 'INVALID_PLAN_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'FORMAT_INVALID' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.create_club_season_atomic(b,gen_random_uuid(),'Other',d,d+7,20,false,NULL,NULL,NULL,2,20,1,'FRIENDLY',1,days,'Arena',prep);
  RAISE EXCEPTION 'CROSS_TENANT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
 BEGIN
  PERFORM public.create_club_season_atomic(c,gen_random_uuid(),'Member',d,d+7,20,false,NULL,NULL,NULL,2,20,1,'FRIENDLY',1,days,'Arena',prep);
  RAISE EXCEPTION 'MEMBER_WRITE_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
 PERFORM public.create_club_season_atomic(c,adm,'Admin',d,d+7,20,false,NULL,NULL,NULL,2,20,2,'CUSTOM',1,days,'Arena',prep);
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.club_seasons)<>2 OR
    (SELECT count(*) FROM gasbola_private.attendance_requests)<>12 OR
    EXISTS(SELECT 1 FROM public.club_seasons WHERE id='62000000-0000-4000-8000-000000000002') OR
    EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE request_id='62000000-0000-4000-8000-000000000002') OR
    EXISTS(SELECT 1 FROM public.club_seasons WHERE plan_teams IS DISTINCT FROM 2 OR revision IS DISTINCT FROM 1)
 THEN RAISE EXCEPTION 'ATOMIC_SEASON_DATABASE_INVARIANT_FAILED'; END IF;
 IF has_function_privilege('anon','public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'UNEXPECTED_EXECUTE_GRANTED'; END IF;
END $$;
SELECT 'ATOMIC_SEASON_PASS' AS result;
-- Edit the first synthetic agenda from the earlier creation test.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE c uuid:='22000000-0000-4000-8000-000000000001'; ag uuid:='52000000-0000-4000-8000-000000000001';
 req uuid:='72000000-0000-4000-8000-000000000001'; bad uuid:='72000000-0000-4000-8000-000000000002';
 t timestamptz:=((now() AT TIME ZONE 'Asia/Jakarta')::date+1+time '23:00') AT TIME ZONE 'Asia/Jakarta';
 prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"}]}'; result jsonb;
BEGIN
 result:=public.edit_club_internal_game_atomic(c,ag,1,req,t,'Arena revised',12,NULL,true,1000,0,2,15,1,'FRIENDLY',1,prep);
 IF result->>'revision' IS DISTINCT FROM '2' OR result->>'capacity' IS DISTINCT FROM '12' OR result->'preparation' IS DISTINCT FROM prep THEN RAISE EXCEPTION 'EDIT_RESULT_MISMATCH'; END IF;
 IF public.edit_club_internal_game_atomic(c,ag,1,req,t,'Arena revised',12,NULL,true,1000,0,2,15,1,'FRIENDLY',1,prep) IS DISTINCT FROM result THEN RAISE EXCEPTION 'EDIT_REPLAY_MISMATCH'; END IF;
 BEGIN
  PERFORM public.edit_club_internal_game_atomic(c,ag,2,bad,t,'Never saved',12,NULL,true,1000,0,2,15,2,'FRIENDLY',1,prep);
  RAISE EXCEPTION 'INVALID_EDIT_ACCEPTED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'FORMAT_INVALID' THEN RAISE; END IF; END;
 BEGIN
  PERFORM public.edit_club_internal_game_atomic(c,ag,1,gen_random_uuid(),t,'Stale',12,NULL,true,1000,0,2,15,1,'FRIENDLY',1,prep);
  RAISE EXCEPTION 'STALE_EDIT_ACCEPTED';
 EXCEPTION WHEN serialization_failure THEN IF SQLERRM<>'STALE' THEN RAISE; END IF; END;
 PERFORM set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
 BEGIN
  PERFORM public.edit_club_internal_game_atomic(c,ag,2,gen_random_uuid(),t,'Denied',12,NULL,true,0,0,NULL,NULL,NULL,NULL,NULL,NULL);
  RAISE EXCEPTION 'MEMBER_EDIT_ACCEPTED'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
INSERT INTO public.formation_drafts(club_id,agenda_id,team_slot,points) VALUES
 ('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',1,'[{"x":10,"y":10}]');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN
 BEGIN
  PERFORM public.edit_club_internal_game_atomic('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',2,gen_random_uuid(),((now() AT TIME ZONE 'Asia/Jakarta')::date+1+time '19:00') AT TIME ZONE 'Asia/Jakarta','Clear',12,NULL,true,0,0,NULL,NULL,NULL,NULL,NULL,NULL);
  RAISE EXCEPTION 'DRAFT_REMOVAL_ACCEPTED'; EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'DRAFT_RECONCILIATION_REQUIRED' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.club_agendas WHERE id='52000000-0000-4000-8000-000000000001' AND revision=2 AND venue='Arena revised' AND plan_match_count=1 AND capacity=12)
 OR (SELECT count(*) FROM gasbola_private.attendance_requests)<>13
 OR (SELECT count(*) FROM public.formation_drafts)<>1
 OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE request_id='72000000-0000-4000-8000-000000000002')
 OR has_function_privilege('anon','public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb)','EXECUTE')
 THEN RAISE EXCEPTION 'EDIT_DATABASE_INVARIANT_FAILED'; END IF;
END $$;
SELECT 'ATOMIC_INTERNAL_GAME_EDIT_PASS' AS result;
ROLLBACK;
SELECT 'ATOMIC_INTERNAL_GAME_PASS' AS result;
