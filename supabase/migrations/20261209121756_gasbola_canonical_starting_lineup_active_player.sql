-- Candidate only. Explicit lineup per fixture; legacy matches stay unchanged.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.match_fixtures ADD COLUMN starting_lineup jsonb, ADD COLUMN lineup_locked_at timestamptz;
ALTER TABLE public.match_fixtures ADD CONSTRAINT match_fixtures_starting_lineup_check CHECK ((starting_lineup IS NULL AND lineup_locked_at IS NULL) OR (starting_lineup IS NOT NULL AND jsonb_typeof(starting_lineup)='object'));
CREATE FUNCTION gasbola_private.validate_fixture_starting_lineup(p_club uuid,p_comp uuid,p_fixture uuid,p_lineup jsonb) RETURNS uuid[] LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE f public.match_fixtures%rowtype; size_n integer; home_ids uuid[]; away_ids uuid[]; all_ids uuid[]; banned uuid[];
BEGIN
 IF jsonb_typeof(p_lineup) IS DISTINCT FROM 'object' OR NOT(p_lineup ?& array['size','home','away','limit','reentry']) OR (p_lineup-array['size','home','away','limit','reentry'])<>'{}'::jsonb
 OR jsonb_typeof(p_lineup->'size') IS DISTINCT FROM 'number' OR (p_lineup->>'size') !~ '^[0-9]{1,2}$'
 OR jsonb_typeof(p_lineup->'home') IS DISTINCT FROM 'array' OR jsonb_typeof(p_lineup->'away') IS DISTINCT FROM 'array'
 OR jsonb_typeof(p_lineup->'reentry') IS DISTINCT FROM 'boolean'
 OR (p_lineup->'limit'<>'null'::jsonb AND (jsonb_typeof(p_lineup->'limit') IS DISTINCT FROM 'number' OR (p_lineup->>'limit') !~ '^[0-9]{1,3}$' OR (p_lineup->>'limit')::integer>100))
 THEN RAISE EXCEPTION 'INVALID_STARTING_LINEUP' USING errcode='22023'; END IF;
 size_n:=(p_lineup->>'size')::integer;
 IF size_n NOT BETWEEN 1 AND 11 OR jsonb_array_length(p_lineup->'home')<>size_n OR jsonb_array_length(p_lineup->'away')<>size_n
 OR EXISTS(SELECT 1 FROM jsonb_array_elements((p_lineup->'home')||(p_lineup->'away')) e WHERE jsonb_typeof(e) IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'INVALID_STARTING_LINEUP' USING errcode='22023'; END IF;
 SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;
 SELECT array_agg(v::uuid) INTO home_ids FROM jsonb_array_elements_text(p_lineup->'home') v;
 SELECT array_agg(v::uuid) INTO away_ids FROM jsonb_array_elements_text(p_lineup->'away') v;
 all_ids:=home_ids||away_ids;
 IF cardinality(all_ids)<>(SELECT count(DISTINCT v) FROM unnest(all_ids) v) THEN RAISE EXCEPTION 'INVALID_STARTING_LINEUP' USING errcode='22023'; END IF;
 IF (SELECT count(*) FROM public.fixture_participants fp JOIN public.competition_participants cp ON (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) WHERE fp.club_id=p_club AND fp.competition_id=p_comp AND fp.fixture_id=p_fixture AND ((cp.team_id=f.home_team_id AND fp.participant_id=any(home_ids)) OR (cp.team_id=f.away_team_id AND fp.participant_id=any(away_ids))))<>cardinality(all_ids) THEN RAISE EXCEPTION 'INVALID_STARTING_LINEUP' USING errcode='22023'; END IF;
 banned:=gasbola_private.fixture_suspended_participants(p_club,p_comp,p_fixture);
 IF all_ids && banned THEN RAISE EXCEPTION 'PLAYER_SUSPENDED' USING errcode='55000'; END IF;
 RETURN all_ids;
END $fn$;
REVOKE ALL ON FUNCTION gasbola_private.validate_fixture_starting_lineup(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION gasbola_private.validate_fixture_live_lineup(p_club uuid,p_comp uuid,p_fixture uuid) RETURNS uuid[] LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE f public.match_fixtures%rowtype; rules jsonb; e record; active uuid[]; appeared uuid[]; dismissed uuid[]:='{}'; yellow_count integer; home_n integer:=0; away_n integer:=0; limit_n integer; reentry boolean;
BEGIN
 SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;
 IF f.starting_lineup IS NULL THEN RETURN NULL; END IF;
 IF f.lineup_locked_at IS NULL THEN
  IF EXISTS(SELECT 1 FROM public.match_events WHERE club_id=p_club AND competition_id=p_comp AND fixture_id=p_fixture AND voided_at IS NULL) THEN RAISE EXCEPTION 'STARTING_LINEUP_KICKOFF_REQUIRED' USING errcode='55000'; END IF;
  RETURN NULL;
 END IF;
 active:=gasbola_private.validate_fixture_starting_lineup(p_club,p_comp,p_fixture,f.starting_lineup);
 appeared:=active; limit_n:=(f.starting_lineup->>'limit')::integer; reentry:=(f.starting_lineup->>'reentry')::boolean;
 SELECT discipline_policy INTO rules FROM public.club_competitions WHERE club_id=p_club AND id=p_comp;
 FOR e IN SELECT me.*,cp.team_id AS outgoing_team FROM public.match_events me JOIN public.competition_participants cp ON (cp.club_id,cp.competition_id,cp.id)=(me.club_id,me.competition_id,me.participant_id) WHERE me.club_id=p_club AND me.competition_id=p_comp AND me.fixture_id=p_fixture AND me.voided_at IS NULL ORDER BY me.event_order LOOP
  IF e.event_type='SUBSTITUTION' THEN
   IF NOT(e.participant_id=any(active)) OR e.incoming_participant_id=any(active) OR e.incoming_participant_id=any(dismissed) OR (NOT reentry AND e.incoming_participant_id=any(appeared)) THEN RAISE EXCEPTION 'INVALID_ACTIVE_SUBSTITUTION' USING errcode='55000'; END IF;
   IF e.outgoing_team=f.home_team_id THEN home_n:=home_n+1; ELSE away_n:=away_n+1; END IF;
   IF limit_n IS NOT NULL AND (home_n>limit_n OR away_n>limit_n) THEN RAISE EXCEPTION 'SUBSTITUTION_LIMIT' USING errcode='55000'; END IF;
   active:=array_append(array_remove(active,e.participant_id),e.incoming_participant_id);
   IF NOT(e.incoming_participant_id=any(appeared)) THEN appeared:=array_append(appeared,e.incoming_participant_id); END IF;
  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','FOUL') THEN
   IF NOT(e.participant_id=any(active)) OR (e.assist_participant_id IS NOT NULL AND NOT(e.assist_participant_id=any(active))) THEN RAISE EXCEPTION 'PLAYER_NOT_ACTIVE' USING errcode='55000'; END IF;
  ELSIF rules IS NOT NULL AND e.event_type IN ('YELLOW_CARD','RED_CARD') THEN
   SELECT count(*) INTO yellow_count FROM public.match_events me WHERE me.club_id=p_club AND me.competition_id=p_comp AND me.fixture_id=p_fixture AND me.participant_id=e.participant_id AND me.event_type='YELLOW_CARD' AND me.voided_at IS NULL AND me.event_order<=e.event_order;
   IF e.event_type='RED_CARD' OR ((rules->>'secondYellow')::boolean AND yellow_count>=2) THEN
    IF NOT(e.participant_id=any(dismissed)) THEN dismissed:=array_append(dismissed,e.participant_id); END IF;
    active:=array_remove(active,e.participant_id);
   END IF;
  END IF;
 END LOOP;
 RETURN (SELECT array_agg(v ORDER BY v) FROM unnest(appeared) v);
END $fn$;
REVOKE ALL ON FUNCTION gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
-- Preserve both configured and locked fixture identity; an unused draft can be explicitly cleared.
CREATE FUNCTION gasbola_private.guard_starting_lineup_fixture() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $guard$
BEGIN
 IF TG_OP='DELETE' THEN
  IF OLD.starting_lineup IS NOT NULL THEN RAISE EXCEPTION 'STARTING_LINEUP_ROSTER_LOCKED' USING errcode='55000'; END IF;
  RETURN OLD;
 END IF;
 IF OLD.starting_lineup IS NOT NULL AND (NEW.id,NEW.club_id,NEW.competition_id,NEW.home_team_id,NEW.away_team_id) IS DISTINCT FROM (OLD.id,OLD.club_id,OLD.competition_id,OLD.home_team_id,OLD.away_team_id) THEN RAISE EXCEPTION 'STARTING_LINEUP_ROSTER_LOCKED' USING errcode='55000'; END IF;
 IF OLD.lineup_locked_at IS NOT NULL AND (NEW.starting_lineup,NEW.lineup_locked_at) IS DISTINCT FROM (OLD.starting_lineup,OLD.lineup_locked_at) THEN RAISE EXCEPTION 'STARTING_LINEUP_LOCKED' USING errcode='55000'; END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION gasbola_private.guard_starting_lineup_fixture() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_starting_lineup_fixture BEFORE UPDATE OR DELETE ON public.match_fixtures FOR EACH ROW EXECUTE FUNCTION gasbola_private.guard_starting_lineup_fixture();
CREATE FUNCTION gasbola_private.guard_starting_lineup_roster() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $guard$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.club_id,NEW.competition_id,NEW.fixture_id,NEW.participant_id) IS NOT DISTINCT FROM (OLD.club_id,OLD.competition_id,OLD.fixture_id,OLD.participant_id) THEN RETURN NEW; END IF;
 END IF;
 IF TG_OP<>'INSERT' THEN
  IF EXISTS(SELECT 1 FROM public.match_fixtures f WHERE (f.club_id,f.competition_id,f.id)=(OLD.club_id,OLD.competition_id,OLD.fixture_id) AND f.starting_lineup IS NOT NULL) THEN RAISE EXCEPTION 'STARTING_LINEUP_ROSTER_LOCKED' USING errcode='55000'; END IF;
 END IF;
 IF TG_OP<>'DELETE' THEN
  IF EXISTS(SELECT 1 FROM public.match_fixtures f WHERE (f.club_id,f.competition_id,f.id)=(NEW.club_id,NEW.competition_id,NEW.fixture_id) AND f.starting_lineup IS NOT NULL) THEN RAISE EXCEPTION 'STARTING_LINEUP_ROSTER_LOCKED' USING errcode='55000'; END IF;
  RETURN NEW;
 END IF;
 RETURN OLD;
END $guard$;
REVOKE ALL ON FUNCTION gasbola_private.guard_starting_lineup_roster() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_starting_lineup_roster BEFORE INSERT OR UPDATE OF club_id,competition_id,fixture_id,participant_id OR DELETE ON public.fixture_participants FOR EACH ROW EXECUTE FUNCTION gasbola_private.guard_starting_lineup_roster();
CREATE FUNCTION gasbola_private.guard_starting_lineup_participant() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $guard$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.club_id,NEW.competition_id,NEW.team_id,NEW.player_id,NEW.guest_id,NEW.is_replacement) IS NOT DISTINCT FROM (OLD.id,OLD.club_id,OLD.competition_id,OLD.team_id,OLD.player_id,OLD.guest_id,OLD.is_replacement) THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.fixture_participants fp JOIN public.match_fixtures f ON (f.club_id,f.competition_id,f.id)=(fp.club_id,fp.competition_id,fp.fixture_id) WHERE (fp.club_id,fp.competition_id,fp.participant_id)=(OLD.club_id,OLD.competition_id,OLD.id) AND f.starting_lineup IS NOT NULL) THEN RAISE EXCEPTION 'STARTING_LINEUP_ROSTER_LOCKED' USING errcode='55000'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION gasbola_private.guard_starting_lineup_participant() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_starting_lineup_participant BEFORE UPDATE OF id,club_id,competition_id,team_id,player_id,guest_id,is_replacement OR DELETE ON public.competition_participants FOR EACH ROW EXECUTE FUNCTION gasbola_private.guard_starting_lineup_participant();
DO $migration$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure AND md5(prosrc)='2360af4eb715ff0541376d1653d91df5';
 IF length(def)-length(replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$,''))<>length($old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$old$,$new$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY','FIXTURE_STARTERS')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$,''))<>length($old$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$,$new$ -- CANONICAL_STARTING_LINEUP_V1_BEGIN
 if p_action='FIXTURE_STARTERS' then
  declare target uuid; current_fixture public.match_fixtures%rowtype; lineup jsonb; previous_lineup jsonb;
  begin
   perform gasbola_private.assert_regular_write_actor();
   if jsonb_array_length(p_teams)<>1 then raise exception 'INVALID_STARTING_LINEUP' using errcode='22023'; end if;
   x:=p_teams->0;
   if jsonb_typeof(x) is distinct from 'object' or not(x ?& array['fixture','lineup']) or (x-array['fixture','lineup'])<>'{}'::jsonb or jsonb_typeof(x->'fixture') is distinct from 'string' then raise exception 'INVALID_STARTING_LINEUP' using errcode='22023'; end if;
   target:=(x->>'fixture')::uuid; lineup:=nullif(x->'lineup','null'::jsonb);
   select * into current_fixture from public.match_fixtures where id=target and club_id=p_club and competition_id=p_competition for update;
   if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   if current_fixture.status<>'SCHEDULED' or current_fixture.lineup_locked_at is not null or current_fixture.finalized_at is not null or current_fixture.clock_end_at is not null or coalesce(current_fixture.clock_remaining_ms,c.duration_minutes::bigint*60000)<>c.duration_minutes::bigint*60000
    or coalesce(current_fixture.home_score,0)<>0 or coalesce(current_fixture.away_score,0)<>0
    or (c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null)))
    or exists(select 1 from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=target)
    or exists(select 1 from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=target and (played or motm or clean_sheet))
    or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'competition'=p_competition::text and ar.payload->>'fixture'=target::text and ar.payload->>'action' in ('MATCH_START','MATCH_FINISH','MATCH_REOPEN') and ar.result is not null) then raise exception 'STARTING_LINEUP_LOCKED' using errcode='55000'; end if;
   if lineup is null then
    if current_fixture.starting_lineup is null then raise exception 'INVALID_STARTING_LINEUP' using errcode='22023'; end if;
   else perform gasbola_private.validate_fixture_starting_lineup(p_club,p_competition,target,lineup); end if;
   previous_lineup:=current_fixture.starting_lineup;
   update public.match_fixtures set starting_lineup=lineup,revision=revision+1 where id=target returning * into current_fixture;
   update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition returning * into c;
   outcome:=jsonb_build_object('competition_id',p_competition,'fixture_id',target,'revision',c.revision,'fixture_revision',current_fixture.revision,'action',p_action,'previous',previous_lineup,'lineup',lineup);
   update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
   return outcome;
  end;
 end if;
 -- CANONICAL_STARTING_LINEUP_V1_END
 -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure AND md5(prosrc)='718e0623a996b20bca24f68916d10825';
 IF length(def)-length(replace(def,$old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;$old$,''))<>length($old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;$old$,$new$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;
  if f.starting_lineup is not null and f.lineup_locked_at is null then
   perform gasbola_private.validate_fixture_starting_lineup(p_club,p_competition,p_fixture,f.starting_lineup);
   update public.match_fixtures set lineup_locked_at=t where id=p_fixture;
  end if;$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ -- A score is never independently accepted from a client.$old$,''))<>length($old$ -- A score is never independently accepted from a client.$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- A score is never independently accepted from a client.$old$,$new$ perform gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture);
 -- A score is never independently accepted from a client.$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure AND md5(prosrc)='d7ccf750ff982fd433dd38db43c48205';
 IF length(def)-length(replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,''))<>length($old$ if p_action='FINISH' and p_goals is null then$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,$new$ if p_action='FINISH' and f.starting_lineup is not null then
  if f.lineup_locked_at is null then raise exception 'STARTING_LINEUP_KICKOFF_REQUIRED' using errcode='55000'; end if;
  if played_ids is distinct from gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture) then raise exception 'STARTING_LINEUP_PLAYED_MISMATCH' using errcode='22023'; end if;
 end if;
 if p_action='FINISH' and p_goals is null then$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure AND md5(prosrc)='c56669382ad40a8fcd2010e622d3749a';
 IF length(def)-length(replace(def,$old$true as formation_eligible_only from public.match_fixtures$old$,''))<>length($old$true as formation_eligible_only from public.match_fixtures$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$true as formation_eligible_only from public.match_fixtures$old$,$new$true as formation_eligible_only,t.starting_lineup,t.lineup_locked_at from public.match_fixtures$new$);
END $migration$;
COMMIT;
