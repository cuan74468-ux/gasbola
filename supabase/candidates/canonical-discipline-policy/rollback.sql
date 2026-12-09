-- Disable frontend configuration first. Do not remove active rules or their audit history.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $rollback$ DECLARE def text; BEGIN
 IF EXISTS(SELECT 1 FROM public.club_competitions WHERE discipline_policy IS NOT NULL) OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE payload->>'action'='COMPETITION_DISCIPLINE_POLICY') THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_HISTORY_EXISTS'; END IF;
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(def)-length(replace(def,$old$t.finalized_at,case when t.status='SCHEDULED' then gasbola_private.fixture_suspended_participants(t.club_id,t.competition_id,t.id) else '{}'::uuid[] end as suspended_participant_ids from public.match_fixtures$old$,'')))<>length($old$t.finalized_at,case when t.status='SCHEDULED' then gasbola_private.fixture_suspended_participants(t.club_id,t.competition_id,t.id) else '{}'::uuid[] end as suspended_participant_ids from public.match_fixtures$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$t.finalized_at,case when t.status='SCHEDULED' then gasbola_private.fixture_suspended_participants(t.club_id,t.competition_id,t.id) else '{}'::uuid[] end as suspended_participant_ids from public.match_fixtures$old$,$new$t.finalized_at from public.match_fixtures$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(def)-length(replace(def,$old$t.venue,t.players_per_team,t.discipline_policy from public.club_competitions$old$,'')))<>length($old$t.venue,t.players_per_team,t.discipline_policy from public.club_competitions$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$t.venue,t.players_per_team,t.discipline_policy from public.club_competitions$old$,$new$t.venue,t.players_per_team from public.club_competitions$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,p_action='REOPEN');
  if p_action='FINISH' then
   perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
   if played_ids && gasbola_private.fixture_suspended_participants(p_club,p_competition,p_fixture) then raise exception 'PLAYER_SUSPENDED' using errcode='55000'; end if;
  end if;
 end if;
$old$,'')))<>length($old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,p_action='REOPEN');
  if p_action='FINISH' then
   perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
   if played_ids && gasbola_private.fixture_suspended_participants(p_club,p_competition,p_fixture) then raise exception 'PLAYER_SUSPENDED' using errcode='55000'; end if;
  end if;
 end if;
$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,p_action='REOPEN');
  if p_action='FINISH' then
   perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
   if played_ids && gasbola_private.fixture_suspended_participants(p_club,p_competition,p_fixture) then raise exception 'PLAYER_SUSPENDED' using errcode='55000'; end if;
  end if;
 end if;
$old$,$new$$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,false);
  perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
 end if;
$old$,'')))<>length($old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,false);
  perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
 end if;
$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,false);
  perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
 end if;
$old$,$new$$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if p_action='DISCIPLINE_POLICY' then
  perform gasbola_private.assert_regular_write_actor();
  if not exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  x:=p_teams->0;
  if jsonb_typeof(x) is distinct from 'object' or not(x ? 'policy') or (x-'policy')<>'{}'::jsonb or not gasbola_private.valid_discipline_policy(nullif(x->'policy','null'::jsonb)) then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  old:=c.discipline_policy;
  update public.club_competitions set discipline_policy=nullif(x->'policy','null'::jsonb),revision=revision+1 where id=p_competition returning * into c;
  outcome:=jsonb_build_object('competition_id',p_competition,'action',p_action,'revision',c.revision,'previous',old,'policy',c.discipline_policy);
  update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
  return outcome;
 end if;
$old$,'')))<>length($old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if p_action='DISCIPLINE_POLICY' then
  perform gasbola_private.assert_regular_write_actor();
  if not exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  x:=p_teams->0;
  if jsonb_typeof(x) is distinct from 'object' or not(x ? 'policy') or (x-'policy')<>'{}'::jsonb or not gasbola_private.valid_discipline_policy(nullif(x->'policy','null'::jsonb)) then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  old:=c.discipline_policy;
  update public.club_competitions set discipline_policy=nullif(x->'policy','null'::jsonb),revision=revision+1 where id=p_competition returning * into c;
  outcome:=jsonb_build_object('competition_id',p_competition,'action',p_action,'revision',c.revision,'previous',old,'policy',c.discipline_policy);
  update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
  return outcome;
 end if;
$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if p_action='DISCIPLINE_POLICY' then
  perform gasbola_private.assert_regular_write_actor();
  if not exists(select 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role='OWNER') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  x:=p_teams->0;
  if jsonb_typeof(x) is distinct from 'object' or not(x ? 'policy') or (x-'policy')<>'{}'::jsonb or not gasbola_private.valid_discipline_policy(nullif(x->'policy','null'::jsonb)) then raise exception 'INVALID_DISCIPLINE_POLICY' using errcode='22023'; end if;
  old:=c.discipline_policy;
  update public.club_competitions set discipline_policy=nullif(x->'policy','null'::jsonb),revision=revision+1 where id=p_competition returning * into c;
  outcome:=jsonb_build_object('competition_id',p_competition,'action',p_action,'revision',c.revision,'previous',old,'policy',c.discipline_policy);
  update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
  return outcome;
 end if;
$old$,$new$$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$,'')))<>length($old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$,$new$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$new$);

END $rollback$;
ALTER TABLE public.club_competitions DROP CONSTRAINT club_competitions_discipline_policy_valid,DROP COLUMN discipline_policy;
DROP FUNCTION gasbola_private.discipline_validate_events(uuid,uuid,uuid);
DROP FUNCTION gasbola_private.discipline_assert_order(uuid,uuid,uuid,boolean);
DROP FUNCTION gasbola_private.fixture_suspended_participants(uuid,uuid,uuid);
DROP FUNCTION gasbola_private.valid_discipline_policy(jsonb);
COMMIT;
