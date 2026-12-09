-- Candidate only; depends on canonical fixture formation and match discipline.
BEGIN;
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
COMMIT;
