-- Candidate only; requires both installed canonical packages.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $migration$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure AND md5(prosrc)='143267b18a9ad47ccbc609045be43aee';
 IF (length(def)-length(replace(def,$old$previous_points jsonb;$old$,'')))<>length($old$previous_points jsonb;$old$) THEN RAISE EXCEPTION 'ELIGIBLE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$previous_points jsonb;$old$,$new$previous_points jsonb; banned uuid[];$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$select count(*) into expected_count from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team;$old$,'')))<>length($old$select count(*) into expected_count from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team;$old$) THEN RAISE EXCEPTION 'ELIGIBLE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$select count(*) into expected_count from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team;$old$,$new$banned:=gasbola_private.fixture_suspended_participants(p_club,p_competition,target_fixture);
   select count(*) into expected_count from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team and not(fp.participant_id=any(banned));$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$if pid=any(player_ids) or not exists(select 1 from public.fixture_participants$old$,'')))<>length($old$if pid=any(player_ids) or not exists(select 1 from public.fixture_participants$old$) THEN RAISE EXCEPTION 'ELIGIBLE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$if pid=any(player_ids) or not exists(select 1 from public.fixture_participants$old$,$new$if pid=any(banned) then raise exception 'PLAYER_SUSPENDED' using errcode='55000'; end if;
    if pid=any(player_ids) or not exists(select 1 from public.fixture_participants$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$   for y in select value from jsonb_array_elements(x->'points') loop
    update public.fixture_participants set formation_x=$old$,'')))<>length($old$   for y in select value from jsonb_array_elements(x->'points') loop
    update public.fixture_participants set formation_x=$old$) THEN RAISE EXCEPTION 'ELIGIBLE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$   for y in select value from jsonb_array_elements(x->'points') loop
    update public.fixture_participants set formation_x=$old$,$new$   -- Clear only currently ineligible coordinates on this unused fixture; prior points are already audited.
   update public.fixture_participants fp set formation_x=null,formation_y=null where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and fp.participant_id=any(banned) and exists(select 1 from public.competition_participants cp where (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) and cp.team_id=target_team);
   for y in select value from jsonb_array_elements(x->'points') loop
    update public.fixture_participants set formation_x=$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(def)-length(replace(def,$old$end as suspended_participant_ids from public.match_fixtures$old$,'')))<>length($old$end as suspended_participant_ids from public.match_fixtures$old$) THEN RAISE EXCEPTION 'ELIGIBLE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$end as suspended_participant_ids from public.match_fixtures$old$,$new$end as suspended_participant_ids,true as formation_eligible_only from public.match_fixtures$new$);
END $migration$;
DO $verify$ BEGIN
IF (SELECT count(*) FROM pg_class WHERE oid IN ('public.fixture_participants'::regclass,'public.club_competitions'::regclass,'public.match_events'::regclass) AND relrowsecurity)<>3 THEN RAISE EXCEPTION 'RLS_GATE_FAILED'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)') AND prosrc LIKE '%banned:=gasbola_private.fixture_suspended_participants%' AND prosrc LIKE '%if pid=any(banned)%') OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('gasbola_private.original_workspace_rows()') AND prosrc LIKE '%true as formation_eligible_only%') THEN RAISE EXCEPTION 'ELIGIBILITY_GATE_FAILED'; END IF;
END $verify$;
COMMIT;
