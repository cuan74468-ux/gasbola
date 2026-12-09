-- Guarded combined rollback; disable feature flags first. Both history guards must pass.
BEGIN;
-- Disable frontend configuration first. Do not remove active rules or their audit history.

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


-- Disable feature flag first. Refuse to erase any saved formation or committed journal history.

SET LOCAL lock_timeout='5s';
DO $rollback$
DECLARE def text; rows_def text; extra text:=$extra$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN
 if p_action='FIXTURE_FORMATION' then
  declare target_fixture uuid; target_team uuid; current_fixture public.match_fixtures%rowtype; previous_points jsonb;
  begin
   perform gasbola_private.assert_regular_write_actor();
   if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_FORMATION' using errcode='22023'; end if;
   x:=p_teams->0;
   if jsonb_typeof(x) is distinct from 'object' or not(x ?& array['fixture','id','points']) or (x-array['fixture','id','points'])<>'{}'::jsonb or jsonb_typeof(x->'fixture') is distinct from 'string' or jsonb_typeof(x->'id') is distinct from 'string' or jsonb_typeof(x->'points') is distinct from 'array' then raise exception 'INVALID_FORMATION' using errcode='22023'; end if;
   target_fixture:=(x->>'fixture')::uuid; target_team:=(x->>'id')::uuid;
   select * into current_fixture from public.match_fixtures where id=target_fixture and club_id=p_club and competition_id=p_competition for update;
   if not found or target_team not in(current_fixture.home_team_id,current_fixture.away_team_id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   if current_fixture.status<>'SCHEDULED' or current_fixture.finalized_at is not null or current_fixture.clock_end_at is not null or coalesce(current_fixture.clock_remaining_ms,c.duration_minutes::bigint*60000)<>c.duration_minutes::bigint*60000
    or (current_fixture.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date
    or coalesce(current_fixture.home_score,0)<>0 or coalesce(current_fixture.away_score,0)<>0
    or (c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null)))
    or exists(select 1 from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=target_fixture)
    or exists(select 1 from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=target_fixture and (played or motm or clean_sheet))
    or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'competition'=p_competition::text and ar.payload->>'fixture'=target_fixture::text and ar.payload->>'action' in ('MATCH_START','MATCH_PAUSE','MATCH_RESET','MATCH_FINISH','MATCH_REOPEN')) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
   select count(*) into expected_count from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team;
   if expected_count not between 1 and 100 or jsonb_array_length(x->'points')<>expected_count then raise exception 'INVALID_FORMATION' using errcode='22023'; end if;
   for y in select value from jsonb_array_elements(x->'points') loop
    if jsonb_typeof(y) is distinct from 'object' or not(y ?& array['id','x','y']) or (y-array['id','x','y'])<>'{}'::jsonb or jsonb_typeof(y->'id') is distinct from 'string' or jsonb_typeof(y->'x') is distinct from 'number' or jsonb_typeof(y->'y') is distinct from 'number' or (y->>'x') !~ '^[0-9]{1,2}$' or (y->>'y') !~ '^[0-9]{1,2}$' or (y->>'x')::integer not between 5 and 95 or (y->>'y')::integer not between 5 and 95 then raise exception 'INVALID_FORMATION' using errcode='22023'; end if;
    pid:=(y->>'id')::uuid;
    if pid=any(player_ids) or not exists(select 1 from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and fp.participant_id=pid and cp.team_id=target_team) then raise exception 'INVALID_FORMATION' using errcode='22023'; end if;
    player_ids:=array_append(player_ids,pid);
   end loop;
   select coalesce(jsonb_agg(jsonb_build_object('id',fp.participant_id,'x',fp.formation_x,'y',fp.formation_y) order by fp.participant_id),'[]'::jsonb) into previous_points from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=target_fixture and cp.team_id=target_team;
   for y in select value from jsonb_array_elements(x->'points') loop
    update public.fixture_participants set formation_x=(y->>'x')::integer,formation_y=(y->>'y')::integer where club_id=p_club and competition_id=p_competition and fixture_id=target_fixture and participant_id=(y->>'id')::uuid;
   end loop;
   update public.match_fixtures set revision=revision+1 where id=target_fixture returning * into current_fixture;
   update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition returning * into c;
   outcome:=jsonb_build_object('competition_id',p_competition,'fixture_id',target_fixture,'team_id',target_team,'revision',c.revision,'fixture_revision',current_fixture.revision,'action',p_action,'previous',previous_points,'points',x->'points');
   update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
   return outcome;
  end;
 end if;
 -- CANONICAL_FIXTURE_FORMATION_V1_END
$extra$;
BEGIN
 IF exists(select 1 from public.fixture_participants where formation_x is not null or formation_y is not null) OR exists(select 1 from gasbola_private.attendance_requests where payload->>'action'='COMPETITION_FIXTURE_FORMATION') THEN RAISE EXCEPTION 'FIXTURE_FORMATION_HISTORY_EXISTS'; END IF;
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,extra,'')))<>length(extra) OR (length(def)-length(replace(def,$a$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$a$,'')))<>length($a$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$a$) THEN RAISE EXCEPTION 'FIXTURE_FORMATION_ROLLBACK_MISMATCH'; END IF;
 EXECUTE replace(replace(def,extra,''),$a$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$a$,$b$p_action not in ('IDENTITY','ROSTER','FORMATION')$b$);
 SELECT pg_get_functiondef(oid) INTO STRICT rows_def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(rows_def)-length(replace(rows_def,$a$t.participant_id,t.played,t.clean_sheet,t.motm,t.formation_x,t.formation_y from public.fixture_participants$a$,'')))<>length($a$t.participant_id,t.played,t.clean_sheet,t.motm,t.formation_x,t.formation_y from public.fixture_participants$a$) THEN RAISE EXCEPTION 'FIXTURE_FORMATION_PROJECTION_MISMATCH'; END IF;
 EXECUTE replace(rows_def,$a$t.participant_id,t.played,t.clean_sheet,t.motm,t.formation_x,t.formation_y from public.fixture_participants$a$,$b$t.participant_id,t.played,t.clean_sheet,t.motm from public.fixture_participants$b$);
END $rollback$;
ALTER TABLE public.fixture_participants DROP CONSTRAINT fixture_participants_formation_bounds, DROP COLUMN formation_x, DROP COLUMN formation_y;


COMMIT;
