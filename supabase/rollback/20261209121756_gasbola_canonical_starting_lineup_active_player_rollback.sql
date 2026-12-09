-- Candidate only. Never drop an explicitly configured or locked lineup.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $rollback$ DECLARE def text; BEGIN
 IF EXISTS(SELECT 1 FROM public.match_fixtures WHERE starting_lineup IS NOT NULL OR lineup_locked_at IS NOT NULL) OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE payload->>'action'='COMPETITION_FIXTURE_STARTERS' AND result IS NOT NULL) THEN RAISE EXCEPTION 'STARTING_LINEUP_HISTORY_EXISTS'; END IF;
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure;
 IF length(def)-length(replace(def,$old$true as formation_eligible_only,t.starting_lineup,t.lineup_locked_at from public.match_fixtures$old$,''))<>length($old$true as formation_eligible_only,t.starting_lineup,t.lineup_locked_at from public.match_fixtures$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$true as formation_eligible_only,t.starting_lineup,t.lineup_locked_at from public.match_fixtures$old$,$new$true as formation_eligible_only from public.match_fixtures$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ if p_action='FINISH' and f.starting_lineup is not null then
  if f.lineup_locked_at is null then raise exception 'STARTING_LINEUP_KICKOFF_REQUIRED' using errcode='55000'; end if;
  if played_ids is distinct from gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture) then raise exception 'STARTING_LINEUP_PLAYED_MISMATCH' using errcode='22023'; end if;
 end if;
 if p_action='FINISH' and p_goals is null then$old$,''))<>length($old$ if p_action='FINISH' and f.starting_lineup is not null then
  if f.lineup_locked_at is null then raise exception 'STARTING_LINEUP_KICKOFF_REQUIRED' using errcode='55000'; end if;
  if played_ids is distinct from gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture) then raise exception 'STARTING_LINEUP_PLAYED_MISMATCH' using errcode='22023'; end if;
 end if;
 if p_action='FINISH' and p_goals is null then$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ if p_action='FINISH' and f.starting_lineup is not null then
  if f.lineup_locked_at is null then raise exception 'STARTING_LINEUP_KICKOFF_REQUIRED' using errcode='55000'; end if;
  if played_ids is distinct from gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture) then raise exception 'STARTING_LINEUP_PLAYED_MISMATCH' using errcode='22023'; end if;
 end if;
 if p_action='FINISH' and p_goals is null then$old$,$new$ if p_action='FINISH' and p_goals is null then$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ perform gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture);
 -- A score is never independently accepted from a client.$old$,''))<>length($old$ perform gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture);
 -- A score is never independently accepted from a client.$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ perform gasbola_private.validate_fixture_live_lineup(p_club,p_competition,p_fixture);
 -- A score is never independently accepted from a client.$old$,$new$ -- A score is never independently accepted from a client.$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;
  if f.starting_lineup is not null and f.lineup_locked_at is null then
   perform gasbola_private.validate_fixture_starting_lineup(p_club,p_competition,p_fixture,f.starting_lineup);
   update public.match_fixtures set lineup_locked_at=t where id=p_fixture;
  end if;$old$,''))<>length($old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;
  if f.starting_lineup is not null and f.lineup_locked_at is null then
   perform gasbola_private.validate_fixture_starting_lineup(p_club,p_competition,p_fixture,f.starting_lineup);
   update public.match_fixtures set lineup_locked_at=t where id=p_fixture;
  end if;$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;
  if f.starting_lineup is not null and f.lineup_locked_at is null then
   perform gasbola_private.validate_fixture_starting_lineup(p_club,p_competition,p_fixture,f.starting_lineup);
   update public.match_fixtures set lineup_locked_at=t where id=p_fixture;
  end if;$old$,$new$  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ -- CANONICAL_STARTING_LINEUP_V1_BEGIN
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
 -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$,''))<>length($old$ -- CANONICAL_STARTING_LINEUP_V1_BEGIN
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
 -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- CANONICAL_STARTING_LINEUP_V1_BEGIN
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
 -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$old$,$new$ -- CANONICAL_FIXTURE_FORMATION_V1_BEGIN$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY','FIXTURE_STARTERS')$old$,''))<>length($old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY','FIXTURE_STARTERS')$old$) THEN RAISE EXCEPTION 'STARTING_LINEUP_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY','FIXTURE_STARTERS')$old$,$new$p_action not in ('IDENTITY','ROSTER','FORMATION','FIXTURE_FORMATION','DISCIPLINE_POLICY')$new$);
END $rollback$;
DROP TRIGGER guard_starting_lineup_participant ON public.competition_participants;
DROP TRIGGER guard_starting_lineup_roster ON public.fixture_participants;
DROP TRIGGER guard_starting_lineup_fixture ON public.match_fixtures;
DROP FUNCTION gasbola_private.guard_starting_lineup_participant();
DROP FUNCTION gasbola_private.guard_starting_lineup_roster();
DROP FUNCTION gasbola_private.guard_starting_lineup_fixture();
DROP FUNCTION gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid);
DROP FUNCTION gasbola_private.validate_fixture_starting_lineup(uuid,uuid,uuid,jsonb);
ALTER TABLE public.match_fixtures DROP CONSTRAINT match_fixtures_starting_lineup_check,DROP COLUMN lineup_locked_at,DROP COLUMN starting_lineup;
COMMIT;
