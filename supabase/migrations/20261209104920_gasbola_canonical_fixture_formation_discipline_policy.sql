-- Installed production DDL 20261209104920. Portable replay omits production-specific row counts and NULL-data assertions.
BEGIN;
-- Candidate only. No historical formation is inferred or backfilled.

SET LOCAL lock_timeout='5s';
ALTER TABLE public.fixture_participants ADD COLUMN formation_x integer, ADD COLUMN formation_y integer;
ALTER TABLE public.fixture_participants ADD CONSTRAINT fixture_participants_formation_bounds CHECK ((formation_x IS NULL AND formation_y IS NULL) OR (formation_x IS NOT NULL AND formation_y IS NOT NULL AND formation_x BETWEEN 5 AND 95 AND formation_y BETWEEN 5 AND 95));
DO $migration$
DECLARE def text; rows_def text; anchor text:=$anchor$ if (c.season_id is not null and exists(select 1 from public.club_seasons$anchor$; extra text:=$extra$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN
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
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure AND md5(prosrc)='4d26ea81765f74dd97e651c50049e7f5';
 IF (length(def)-length(replace(def,anchor,'')))<>length(anchor) OR (length(def)-length(replace(def,$a$p_action not in ('IDENTITY','ROSTER','FORMATION')$a$,'')))<>length($a$p_action not in ('IDENTITY','ROSTER','FORMATION')$a$) THEN RAISE EXCEPTION 'FIXTURE_FORMATION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(replace(def,$a$p_action not in ('IDENTITY','ROSTER','FORMATION')$a$,$b$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$b$),anchor,extra||anchor);
 SELECT pg_get_functiondef(oid) INTO STRICT rows_def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(rows_def)-length(replace(rows_def,$a$t.participant_id,t.played,t.clean_sheet,t.motm from public.fixture_participants$a$,'')))<>length($a$t.participant_id,t.played,t.clean_sheet,t.motm from public.fixture_participants$a$) THEN RAISE EXCEPTION 'FIXTURE_FORMATION_PROJECTION_MISMATCH'; END IF;
 EXECUTE replace(rows_def,$a$t.participant_id,t.played,t.clean_sheet,t.motm from public.fixture_participants$a$,$b$t.participant_id,t.played,t.clean_sheet,t.motm,t.formation_x,t.formation_y from public.fixture_participants$b$);
END $migration$;


-- Candidate only; depends on canonical fixture formation and match discipline.

SET LOCAL lock_timeout='5s';
CREATE FUNCTION gasbola_private.valid_discipline_policy(p jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $fn$
 SELECT CASE WHEN p IS NULL THEN true
 WHEN jsonb_typeof(p) IS DISTINCT FROM 'object' THEN false
 WHEN NOT(p ?& array['secondYellow','redBan','yellowLimit','yellowBan']) OR (p-array['secondYellow','redBan','yellowLimit','yellowBan'])<>'{}'::jsonb THEN false
 WHEN jsonb_typeof(p->'secondYellow') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p->'redBan') IS DISTINCT FROM 'number' OR jsonb_typeof(p->'yellowLimit') IS DISTINCT FROM 'number' OR jsonb_typeof(p->'yellowBan') IS DISTINCT FROM 'number' THEN false
 WHEN (p->>'redBan') !~ '^[0-5]$' OR (p->>'yellowLimit') !~ '^(0|[2-9]|10)$' OR (p->>'yellowBan') !~ '^[0-5]$' THEN false
 ELSE ((p->>'yellowLimit')::int=0 AND (p->>'yellowBan')::int=0) OR ((p->>'yellowLimit')::int>=2 AND (p->>'yellowBan')::int>=1) END
$fn$;
ALTER TABLE public.club_competitions ADD COLUMN discipline_policy jsonb;
ALTER TABLE public.club_competitions ADD CONSTRAINT club_competitions_discipline_policy_valid CHECK (gasbola_private.valid_discipline_policy(discipline_policy));
-- Pure derivation from active events in completed fixtures, never another event/score store.
-- A suspension is served by the next completed fixture(s) of the team for which it was earned.
CREATE FUNCTION gasbola_private.fixture_suspended_participants(p_club uuid,p_comp uuid,p_fixture uuid) RETURNS uuid[] LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE rules jsonb; target public.match_fixtures%rowtype; member_row record; prev record; balance integer; yellow integer; penalty integer; ban_team uuid; out_ids uuid[]:='{}'; lim integer; red_ban integer; yellow_ban integer;
BEGIN
 SELECT discipline_policy INTO rules FROM public.club_competitions WHERE club_id=p_club AND id=p_comp;
 IF rules IS NULL THEN RETURN out_ids; END IF;
 lim:=(rules->>'yellowLimit')::int;red_ban:=(rules->>'redBan')::int;yellow_ban:=(rules->>'yellowBan')::int;
 IF red_ban=0 AND lim=0 THEN RETURN out_ids; END IF;
 SELECT * INTO target FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;
 IF NOT FOUND THEN RETURN out_ids; END IF;
 FOR member_row IN SELECT cp.id,cp.player_id,cp.guest_id FROM public.fixture_participants fp JOIN public.competition_participants cp ON (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) WHERE fp.club_id=p_club AND fp.competition_id=p_comp AND fp.fixture_id=p_fixture LOOP
  balance:=0;yellow:=0;ban_team:=null;
  FOR prev IN
   SELECT mf.id,mf.home_team_id,mf.away_team_id,card.yellows,card.reds,card.team_id
   FROM public.match_fixtures mf
   CROSS JOIN LATERAL (
    SELECT count(*) FILTER(WHERE me.event_type='YELLOW_CARD')::int AS yellows,count(*) FILTER(WHERE me.event_type='RED_CARD')::int AS reds,(array_agg(cp.team_id ORDER BY me.event_order) FILTER(WHERE me.event_type IN ('YELLOW_CARD','RED_CARD')))[1] AS team_id
    FROM public.match_events me JOIN public.competition_participants cp ON (cp.club_id,cp.competition_id,cp.id)=(me.club_id,me.competition_id,me.participant_id)
    WHERE me.club_id=p_club AND me.competition_id=p_comp AND me.fixture_id=mf.id AND me.voided_at IS NULL AND me.event_type IN ('YELLOW_CARD','RED_CARD') AND cp.player_id IS NOT DISTINCT FROM member_row.player_id AND cp.guest_id IS NOT DISTINCT FROM member_row.guest_id
   ) card
   WHERE mf.club_id=p_club AND mf.competition_id=p_comp AND mf.status='FINISHED' AND (mf.starts_at,coalesce(mf.fixture_number,0),mf.id)<(target.starts_at,coalesce(target.fixture_number,0),target.id)
   ORDER BY mf.starts_at,coalesce(mf.fixture_number,0),mf.id
  LOOP
   IF balance>0 AND ban_team IN(prev.home_team_id,prev.away_team_id) THEN balance:=balance-1; END IF;
   penalty:=0;
   IF prev.reds>0 OR ((rules->>'secondYellow')::boolean AND prev.yellows>=2) THEN penalty:=red_ban; END IF;
   IF lim>0 THEN
    yellow:=yellow+prev.yellows;
    IF yellow>=lim THEN penalty:=greatest(penalty,yellow_ban);yellow:=yellow%lim;END IF;
   END IF;
   IF penalty>0 AND penalty>=balance THEN balance:=penalty;ban_team:=prev.team_id; END IF;
  END LOOP;
  IF balance>0 THEN out_ids:=array_append(out_ids,member_row.id); END IF;
 END LOOP;
 RETURN out_ids;
END $fn$;
-- If suspensions are enabled, enforce the configured fixture order. No historic rewrite
-- after a subsequent fixture is used: corrections must be made in reverse order.
CREATE FUNCTION gasbola_private.discipline_assert_order(p_club uuid,p_comp uuid,p_fixture uuid,p_reopen boolean) RETURNS void LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE rules jsonb; target public.match_fixtures%rowtype;
BEGIN
 SELECT discipline_policy INTO rules FROM public.club_competitions WHERE club_id=p_club AND id=p_comp;
 IF rules IS NULL OR ((rules->>'redBan')::int=0 AND (rules->>'yellowLimit')::int=0) THEN RETURN; END IF;
 SELECT * INTO target FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING errcode='42501'; END IF;
 IF NOT p_reopen AND EXISTS(SELECT 1 FROM public.match_fixtures f WHERE f.club_id=p_club AND f.competition_id=p_comp AND (f.starts_at,coalesce(f.fixture_number,0),f.id)<(target.starts_at,coalesce(target.fixture_number,0),target.id) AND f.status<>'FINISHED') THEN RAISE EXCEPTION 'DISCIPLINE_MATCH_ORDER' USING errcode='55000'; END IF;
 IF EXISTS(SELECT 1 FROM public.match_fixtures f WHERE f.club_id=p_club AND f.competition_id=p_comp AND (f.starts_at,coalesce(f.fixture_number,0),f.id)>(target.starts_at,coalesce(target.fixture_number,0),target.id)
  AND (f.status<>'SCHEDULED' OR f.finalized_at IS NOT NULL OR f.clock_end_at IS NOT NULL OR EXISTS(SELECT 1 FROM public.match_events e WHERE e.club_id=p_club AND e.competition_id=p_comp AND e.fixture_id=f.id) OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.club_id=p_club AND ar.payload->>'competition'=p_comp::text AND ar.payload->>'fixture'=f.id::text AND ar.payload->>'action' IN ('MATCH_START','MATCH_FINISH','MATCH_REOPEN') AND ar.result IS NOT NULL))) THEN RAISE EXCEPTION 'DISCIPLINE_LATER_MATCH_USED' USING errcode='55000'; END IF;
END $fn$;
CREATE FUNCTION gasbola_private.discipline_validate_events(p_club uuid,p_comp uuid,p_fixture uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE rules jsonb; banned uuid[];
BEGIN
 SELECT discipline_policy INTO rules FROM public.club_competitions WHERE club_id=p_club AND id=p_comp;
 IF rules IS NULL THEN RETURN; END IF;
 banned:=gasbola_private.fixture_suspended_participants(p_club,p_comp,p_fixture);
 IF EXISTS(SELECT 1 FROM public.match_events e WHERE e.club_id=p_club AND e.competition_id=p_comp AND e.fixture_id=p_fixture AND e.voided_at IS NULL AND (e.participant_id=any(banned) OR e.assist_participant_id=any(banned))) THEN RAISE EXCEPTION 'PLAYER_SUSPENDED' USING errcode='55000'; END IF;
 IF EXISTS(
 SELECT 1 FROM public.match_events e CROSS JOIN LATERAL unnest(array[e.participant_id,e.assist_participant_id]) AS actor(id)
 WHERE e.club_id=p_club AND e.competition_id=p_comp AND e.fixture_id=p_fixture AND e.voided_at IS NULL AND e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST') AND actor.id IS NOT NULL
 AND (EXISTS(SELECT 1 FROM public.match_events p WHERE p.club_id=p_club AND p.competition_id=p_comp AND p.fixture_id=p_fixture AND p.voided_at IS NULL AND p.event_order<e.event_order AND p.participant_id=actor.id AND p.event_type='RED_CARD')
 OR ((rules->>'secondYellow')::boolean AND (SELECT count(*) FROM public.match_events p WHERE p.club_id=p_club AND p.competition_id=p_comp AND p.fixture_id=p_fixture AND p.voided_at IS NULL AND p.event_order<e.event_order AND p.participant_id=actor.id AND p.event_type='YELLOW_CARD')>=2))
 ) THEN RAISE EXCEPTION 'PLAYER_DISMISSED' USING errcode='55000'; END IF;
END $fn$;
-- Helpers remain private; no direct RPC or table write grant.
REVOKE ALL ON FUNCTION gasbola_private.valid_discipline_policy(jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION gasbola_private.fixture_suspended_participants(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION gasbola_private.discipline_assert_order(uuid,uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION gasbola_private.discipline_validate_events(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

DO $migration$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$old$,'')))<>length($old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION')$old$,$new$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF (length(def)-length(replace(def,$old$ -- CANONICAL_FORMATION_V1:$old$,'')))<>length($old$ -- CANONICAL_FORMATION_V1:$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_FORMATION_V1:$old$,$new$ -- CANONICAL_DISCIPLINE_POLICY_V1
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
 -- CANONICAL_FORMATION_V1:$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure AND md5(prosrc)='dcbe2c735f90b2386ca224db36699988';
 IF (length(def)-length(replace(def,$old$ -- A score is never independently accepted from a client.$old$,'')))<>length($old$ -- A score is never independently accepted from a client.$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- A score is never independently accepted from a client.$old$,$new$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,false);
  perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
 end if;
 -- A score is never independently accepted from a client.$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure AND md5(prosrc)='7bafe0670c8f6835747f9efdffb04166';
 IF (length(def)-length(replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,'')))<>length($old$ if p_action='FINISH' and p_goals is null then$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,$new$ -- CANONICAL_DISCIPLINE_POLICY_V1
 if c.discipline_policy is not null then
  perform gasbola_private.discipline_assert_order(p_club,p_competition,p_fixture,p_action='REOPEN');
  if p_action='FINISH' then
   perform gasbola_private.discipline_validate_events(p_club,p_competition,p_fixture);
   if played_ids && gasbola_private.fixture_suspended_participants(p_club,p_competition,p_fixture) then raise exception 'PLAYER_SUSPENDED' using errcode='55000'; end if;
  end if;
 end if;
 if p_action='FINISH' and p_goals is null then$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(def)-length(replace(def,$old$t.venue,t.players_per_team from public.club_competitions$old$,'')))<>length($old$t.venue,t.players_per_team from public.club_competitions$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$t.venue,t.players_per_team from public.club_competitions$old$,$new$t.venue,t.players_per_team,t.discipline_policy from public.club_competitions$new$);

 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF (length(def)-length(replace(def,$old$t.finalized_at from public.match_fixtures$old$,'')))<>length($old$t.finalized_at from public.match_fixtures$old$) THEN RAISE EXCEPTION 'DISCIPLINE_POLICY_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$t.finalized_at from public.match_fixtures$old$,$new$t.finalized_at,case when t.status='SCHEDULED' then gasbola_private.fixture_suspended_participants(t.club_id,t.competition_id,t.id) else '{}'::uuid[] end as suspended_participant_ids from public.match_fixtures$new$);

END $migration$;


DO $verify$ BEGIN
IF (SELECT count(*) FROM pg_class WHERE oid IN ('public.fixture_participants'::regclass,'public.club_competitions'::regclass,'public.match_events'::regclass) AND relrowsecurity)<>3 THEN RAISE EXCEPTION 'RLS_GATE_FAILED'; END IF;
IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('valid_discipline_policy','fixture_suspended_participants','discipline_assert_order','discipline_validate_events') AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'HELPER_ACL_FAILED'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid=to_regprocedure('gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)') AND prosrc LIKE '%FIXTURE_FORMATION%' AND prosrc LIKE '%DISCIPLINE_POLICY%') THEN RAISE EXCEPTION 'CANONICAL_ACTION_MISSING'; END IF;
END $verify$;
COMMIT;
