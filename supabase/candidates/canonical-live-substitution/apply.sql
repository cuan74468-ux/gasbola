-- Candidate only. The existing RPC second-player argument is transport only: incoming never becomes assist.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.match_events ADD COLUMN incoming_participant_id uuid;
ALTER TABLE public.match_events ADD CONSTRAINT match_events_incoming_fixture_fk FOREIGN KEY(club_id,competition_id,fixture_id,incoming_participant_id) REFERENCES public.fixture_participants(club_id,competition_id,fixture_id,participant_id);
ALTER TABLE public.match_events DROP CONSTRAINT match_events_event_type_check;
ALTER TABLE public.match_events ADD CONSTRAINT match_events_event_type_check CHECK(event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION'));
ALTER TABLE public.match_events ADD CONSTRAINT match_events_substitution_check CHECK((event_type='SUBSTITUTION' AND incoming_participant_id IS NOT NULL AND incoming_participant_id<>participant_id AND assist_participant_id IS NULL AND minute IS NOT NULL) OR (event_type<>'SUBSTITUTION' AND incoming_participant_id IS NULL));
CREATE FUNCTION gasbola_private.validate_fixture_substitutions(p_club uuid,p_comp uuid,p_fixture uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE e record; off_pitch uuid[]:='{}'; on_pitch uuid[]:='{}';
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.match_events WHERE club_id=p_club AND competition_id=p_comp AND fixture_id=p_fixture AND voided_at IS NULL AND event_type='SUBSTITUTION') THEN RETURN; END IF;
 FOR e IN SELECT me.*,cp.team_id as outgoing_team,inc.team_id as incoming_team FROM public.match_events me JOIN public.competition_participants cp ON (cp.club_id,cp.competition_id,cp.id)=(me.club_id,me.competition_id,me.participant_id) LEFT JOIN public.competition_participants inc ON (inc.club_id,inc.competition_id,inc.id)=(me.club_id,me.competition_id,me.incoming_participant_id) WHERE me.club_id=p_club AND me.competition_id=p_comp AND me.fixture_id=p_fixture AND me.voided_at IS NULL ORDER BY me.event_order LOOP
  IF e.event_type='SUBSTITUTION' THEN
   IF e.outgoing_team IS DISTINCT FROM e.incoming_team OR e.participant_id=any(off_pitch) OR e.incoming_participant_id=any(on_pitch) THEN RAISE EXCEPTION 'INVALID_SUBSTITUTION_SEQUENCE' USING errcode='55000'; END IF;
   off_pitch:=array_append(off_pitch,e.participant_id);
   on_pitch:=array_remove(on_pitch,e.participant_id);
   off_pitch:=array_remove(off_pitch,e.incoming_participant_id);
   on_pitch:=array_append(on_pitch,e.incoming_participant_id);
  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST') THEN
   IF e.participant_id=any(off_pitch) OR e.assist_participant_id=any(off_pitch) THEN
    RAISE EXCEPTION 'PLAYER_SUBSTITUTED_OUT' USING errcode='55000';
   END IF;
   -- Recorded playing activity establishes presence for this sequence only.
   -- Do not infer starters or presence from a card issued to a bench player.
   IF NOT (e.participant_id=any(on_pitch)) THEN on_pitch:=array_append(on_pitch,e.participant_id); END IF;
   IF e.assist_participant_id IS NOT NULL AND NOT (e.assist_participant_id=any(on_pitch)) THEN on_pitch:=array_append(on_pitch,e.assist_participant_id); END IF;
  END IF;
 END LOOP;
END $fn$;
REVOKE ALL ON FUNCTION gasbola_private.validate_fixture_substitutions(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

DO $migration$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure AND md5(prosrc)='1e032248a8483669e13b0b4494daba5d';
 IF length(def)-length(replace(def,$old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL')$old$,''))<>length($old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL')$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL')$old$,$new$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$(p_assist is not null and (p_kind<>'GOAL' or p_assist=p_participant))$old$,''))<>length($old$(p_assist is not null and (p_kind<>'GOAL' or p_assist=p_participant))$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$(p_assist is not null and (p_kind<>'GOAL' or p_assist=p_participant))$old$,$new$(p_assist is not null and (p_kind not in ('GOAL','SUBSTITUTION') or p_assist=p_participant)) or (p_kind='SUBSTITUTION' and p_assist is null)$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$  if e.id is not null then previous:=to_jsonb(e); end if;$old$,''))<>length($old$  if e.id is not null then previous:=to_jsonb(e); end if;$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$  if e.id is not null then previous:=to_jsonb(e); end if;$old$,$new$  if p_action='EDIT' and ((e.event_type='SUBSTITUTION')<>(p_kind='SUBSTITUTION')) then raise exception 'SUBSTITUTION_KIND_LOCKED' using errcode='22023'; end if;
  if p_action in ('ADD','EDIT') and p_kind='SUBSTITUTION' and not exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'competition'=p_competition::text and ar.payload->>'fixture'=p_fixture::text and ar.payload->>'action'='MATCH_START' and ar.result is not null) then raise exception 'SUBSTITUTION_BEFORE_KICKOFF' using errcode='55000'; end if;
  if e.id is not null then previous:=to_jsonb(e); end if;$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$participant_id,assist_participant_id,event_type,event_order,minute,note) values(p_event,p_club,p_competition,p_fixture,p_participant,p_assist,p_kind,v_order,p_minute,note_text)$old$,''))<>length($old$participant_id,assist_participant_id,event_type,event_order,minute,note) values(p_event,p_club,p_competition,p_fixture,p_participant,p_assist,p_kind,v_order,p_minute,note_text)$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$participant_id,assist_participant_id,event_type,event_order,minute,note) values(p_event,p_club,p_competition,p_fixture,p_participant,p_assist,p_kind,v_order,p_minute,note_text)$old$,$new$participant_id,assist_participant_id,incoming_participant_id,event_type,event_order,minute,note) values(p_event,p_club,p_competition,p_fixture,p_participant,case when p_kind='GOAL' then p_assist end,case when p_kind='SUBSTITUTION' then p_assist end,p_kind,v_order,p_minute,note_text)$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$set participant_id=p_participant,assist_participant_id=p_assist,event_type=p_kind$old$,''))<>length($old$set participant_id=p_participant,assist_participant_id=p_assist,event_type=p_kind$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$set participant_id=p_participant,assist_participant_id=p_assist,event_type=p_kind$old$,$new$set participant_id=p_participant,assist_participant_id=case when p_kind='GOAL' then p_assist end,incoming_participant_id=case when p_kind='SUBSTITUTION' then p_assist end,event_type=p_kind$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$ -- A score is never independently accepted from a client.$old$,''))<>length($old$ -- A score is never independently accepted from a client.$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ -- A score is never independently accepted from a client.$old$,$new$ perform gasbola_private.validate_fixture_substitutions(p_club,p_competition,p_fixture);
 -- A score is never independently accepted from a client.$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure AND md5(prosrc)='0074167c2223b1a9517cf7e9ee45f6ed';
 IF length(def)-length(replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,''))<>length($old$ if p_action='FINISH' and p_goals is null then$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ if p_action='FINISH' and p_goals is null then$old$,$new$ if p_action='FINISH' then perform gasbola_private.validate_fixture_substitutions(p_club,p_competition,p_fixture); end if;
 if p_action='FINISH' and p_goals is null then$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$(me.assist_participant_id is not null and not(me.assist_participant_id=any(played_ids)))$old$,''))<>length($old$(me.assist_participant_id is not null and not(me.assist_participant_id=any(played_ids)))$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$(me.assist_participant_id is not null and not(me.assist_participant_id=any(played_ids)))$old$,$new$(me.assist_participant_id is not null and not(me.assist_participant_id=any(played_ids))) or (me.incoming_participant_id is not null and not(me.incoming_participant_id=any(played_ids)))$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$not(me.participant_id=any(played_ids))$old$,''))<>length($old$not(me.participant_id=any(played_ids))$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$not(me.participant_id=any(played_ids))$old$,$new$(me.event_type not in ('YELLOW_CARD','RED_CARD') and not(me.participant_id=any(played_ids)))$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.discipline_validate_events(uuid,uuid,uuid)'::regprocedure AND md5(prosrc)='7937064154e0321be021f8435c6a55af';
 IF length(def)-length(replace(def,$old$e.assist_participant_id=any(banned)))$old$,''))<>length($old$e.assist_participant_id=any(banned)))$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$e.assist_participant_id=any(banned)))$old$,$new$e.assist_participant_id=any(banned) OR e.incoming_participant_id=any(banned)))$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.discipline_validate_events(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$unnest(array[e.participant_id,e.assist_participant_id])$old$,''))<>length($old$unnest(array[e.participant_id,e.assist_participant_id])$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$unnest(array[e.participant_id,e.assist_participant_id])$old$,$new$unnest(array[e.participant_id,e.assist_participant_id,e.incoming_participant_id])$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.discipline_validate_events(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST')$old$,''))<>length($old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST')$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST')$old$,$new$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','SUBSTITUTION')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.original_workspace_rows()'::regprocedure AND md5(prosrc)='01752db37fa68b69a40e83ce0dbc2db9';
 IF length(def)-length(replace(def,$old$t.participant_id,t.assist_participant_id,t.event_type,t.event_order$old$,''))<>length($old$t.participant_id,t.assist_participant_id,t.event_type,t.event_order$old$) THEN RAISE EXCEPTION 'SUBSTITUTION_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$t.participant_id,t.assist_participant_id,t.event_type,t.event_order$old$,$new$t.participant_id,t.assist_participant_id,t.incoming_participant_id,t.event_type,t.event_order$new$);
END $migration$;
COMMIT;
