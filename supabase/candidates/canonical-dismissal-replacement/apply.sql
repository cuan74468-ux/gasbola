-- Candidate: referee-authorized replenishment, no automatic FIFA timing claim.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.match_events DROP CONSTRAINT match_events_event_type_check,DROP CONSTRAINT match_events_substitution_check;
ALTER TABLE public.match_events ADD CONSTRAINT match_events_event_type_check CHECK(event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION','DISMISSAL_REPLACEMENT')),ADD CONSTRAINT match_events_substitution_check CHECK((event_type IN ('SUBSTITUTION','DISMISSAL_REPLACEMENT') AND incoming_participant_id IS NOT NULL AND incoming_participant_id<>participant_id AND assist_participant_id IS NULL AND minute IS NOT NULL AND (event_type<>'DISMISSAL_REPLACEMENT' OR char_length(btrim(note))>=3)) OR (event_type NOT IN ('SUBSTITUTION','DISMISSAL_REPLACEMENT') AND incoming_participant_id IS NULL));
DO $migration$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_starting_lineup(uuid,uuid,uuid,jsonb)'::regprocedure AND md5(prosrc)='66947c062bb4056371d26936c511955c';
 IF length(def)-length(replace(def,$old$(p_lineup-array['size','home','away','limit','reentry'])$old$,''))<>length($old$(p_lineup-array['size','home','away','limit','reentry'])$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$(p_lineup-array['size','home','away','limit','reentry'])$old$,$new$(p_lineup-array['size','home','away','limit','reentry','dismissalReplacement'])$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_starting_lineup(uuid,uuid,uuid,jsonb)'::regprocedure;
 IF length(def)-length(replace(def,$old$ OR jsonb_typeof(p_lineup->'reentry') IS DISTINCT FROM 'boolean'$old$,''))<>length($old$ OR jsonb_typeof(p_lineup->'reentry') IS DISTINCT FROM 'boolean'$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ OR jsonb_typeof(p_lineup->'reentry') IS DISTINCT FROM 'boolean'$old$,$new$ OR jsonb_typeof(p_lineup->'reentry') IS DISTINCT FROM 'boolean'
 OR (p_lineup ? 'dismissalReplacement' AND jsonb_typeof(p_lineup->'dismissalReplacement') IS DISTINCT FROM 'boolean')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_starting_lineup(uuid,uuid,uuid,jsonb)'::regprocedure;
 IF length(def)-length(replace(def,$old$ SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;$old$,''))<>length($old$ SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;$old$,$new$ SELECT * INTO STRICT f FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture;
 IF coalesce((p_lineup->>'dismissalReplacement')::boolean,false) AND NOT EXISTS(SELECT 1 FROM public.club_competitions WHERE club_id=p_club AND id=p_comp AND discipline_policy IS NOT NULL) THEN RAISE EXCEPTION 'DISMISSAL_POLICY_REQUIRED' USING errcode='55000'; END IF;$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid)'::regprocedure AND md5(prosrc)='97a5cfdfecd59293f6591001fbf212c9';
 IF length(def)-length(replace(def,$old$dismissed uuid[]:='{}';$old$,''))<>length($old$dismissed uuid[]:='{}';$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$dismissed uuid[]:='{}';$old$,$new$dismissed uuid[]:='{}'; vacancies uuid[]:='{}';$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$ IF f.starting_lineup IS NULL THEN RETURN NULL; END IF;$old$,''))<>length($old$ IF f.starting_lineup IS NULL THEN RETURN NULL; END IF;$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ IF f.starting_lineup IS NULL THEN RETURN NULL; END IF;$old$,$new$ IF f.starting_lineup IS NULL THEN
  IF EXISTS(SELECT 1 FROM public.match_events WHERE club_id=p_club AND competition_id=p_comp AND fixture_id=p_fixture AND voided_at IS NULL AND event_type='DISMISSAL_REPLACEMENT') THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_NOT_ALLOWED' USING errcode='55000'; END IF;
  RETURN NULL;
 END IF;$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','FOUL') THEN$old$,''))<>length($old$  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','FOUL') THEN$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','FOUL') THEN$old$,$new$  ELSIF e.event_type='DISMISSAL_REPLACEMENT' THEN
   IF NOT coalesce((f.starting_lineup->>'dismissalReplacement')::boolean,false) OR rules IS NULL OR NOT(e.participant_id=any(vacancies)) OR e.incoming_participant_id=any(active) OR e.incoming_participant_id=any(dismissed) OR (NOT reentry AND e.incoming_participant_id=any(appeared)) OR char_length(btrim(e.note))<3
    OR NOT EXISTS(SELECT 1 FROM public.competition_participants cp WHERE (cp.club_id,cp.competition_id,cp.id)=(p_club,p_comp,e.incoming_participant_id) AND cp.team_id=e.outgoing_team)
   THEN RAISE EXCEPTION 'INVALID_DISMISSAL_REPLACEMENT' USING errcode='55000'; END IF;
   -- This is an authorized replenishment, not an ordinary substitution; one vacancy can be consumed once.
   vacancies:=array_remove(vacancies,e.participant_id);
   active:=array_append(active,e.incoming_participant_id);
   IF NOT(e.incoming_participant_id=any(appeared)) THEN appeared:=array_append(appeared,e.incoming_participant_id); END IF;
  ELSIF e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','FOUL') THEN$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_live_lineup(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$    active:=array_remove(active,e.participant_id);$old$,''))<>length($old$    active:=array_remove(active,e.participant_id);$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$    active:=array_remove(active,e.participant_id);$old$,$new$    IF e.participant_id=any(active) THEN vacancies:=array_append(vacancies,e.participant_id); END IF;
    active:=array_remove(active,e.participant_id);$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.validate_fixture_substitutions(uuid,uuid,uuid)'::regprocedure AND md5(prosrc)='d11aec6f0bdd5e990b315fae0e3323da';
 IF length(def)-length(replace(def,$old$ IF NOT EXISTS(SELECT 1 FROM public.match_events WHERE$old$,''))<>length($old$ IF NOT EXISTS(SELECT 1 FROM public.match_events WHERE$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$ IF NOT EXISTS(SELECT 1 FROM public.match_events WHERE$old$,$new$ IF EXISTS(SELECT 1 FROM public.match_fixtures WHERE club_id=p_club AND competition_id=p_comp AND id=p_fixture AND lineup_locked_at IS NOT NULL) THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.match_events WHERE$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure AND md5(prosrc)='0ecfe6b2081beaebaf27c6ca1ac28745';
 IF length(def)-length(replace(def,$old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION')$old$,''))<>length($old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION')$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION')$old$,$new$p_kind not in ('GOAL','OWN_GOAL','SAVE','YELLOW_CARD','RED_CARD','FOUL','SUBSTITUTION','DISMISSAL_REPLACEMENT')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$p_kind not in ('GOAL','SUBSTITUTION')$old$,''))<>length($old$p_kind not in ('GOAL','SUBSTITUTION')$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_kind not in ('GOAL','SUBSTITUTION')$old$,$new$p_kind not in ('GOAL','SUBSTITUTION','DISMISSAL_REPLACEMENT')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$(p_kind='SUBSTITUTION' and p_assist is null)$old$,''))<>length($old$(p_kind='SUBSTITUTION' and p_assist is null)$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$(p_kind='SUBSTITUTION' and p_assist is null)$old$,$new$(p_kind in ('SUBSTITUTION','DISMISSAL_REPLACEMENT') and p_assist is null)$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$if p_action='EDIT' and ((e.event_type='SUBSTITUTION')<>(p_kind='SUBSTITUTION'))$old$,''))<>length($old$if p_action='EDIT' and ((e.event_type='SUBSTITUTION')<>(p_kind='SUBSTITUTION'))$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$if p_action='EDIT' and ((e.event_type='SUBSTITUTION')<>(p_kind='SUBSTITUTION'))$old$,$new$if p_action='EDIT' and ((e.event_type in ('SUBSTITUTION','DISMISSAL_REPLACEMENT') or p_kind in ('SUBSTITUTION','DISMISSAL_REPLACEMENT')) and e.event_type<>p_kind)$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$p_action in ('ADD','EDIT') and p_kind='SUBSTITUTION'$old$,''))<>length($old$p_action in ('ADD','EDIT') and p_kind='SUBSTITUTION'$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$p_action in ('ADD','EDIT') and p_kind='SUBSTITUTION'$old$,$new$p_action in ('ADD','EDIT') and p_kind in ('SUBSTITUTION','DISMISSAL_REPLACEMENT')$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$case when p_kind='SUBSTITUTION' then p_assist end,p_kind,v_order$old$,''))<>length($old$case when p_kind='SUBSTITUTION' then p_assist end,p_kind,v_order$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$case when p_kind='SUBSTITUTION' then p_assist end,p_kind,v_order$old$,$new$case when p_kind in ('SUBSTITUTION','DISMISSAL_REPLACEMENT') then p_assist end,p_kind,v_order$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure;
 IF length(def)-length(replace(def,$old$incoming_participant_id=case when p_kind='SUBSTITUTION' then p_assist end,event_type$old$,''))<>length($old$incoming_participant_id=case when p_kind='SUBSTITUTION' then p_assist end,event_type$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$incoming_participant_id=case when p_kind='SUBSTITUTION' then p_assist end,event_type$old$,$new$incoming_participant_id=case when p_kind in ('SUBSTITUTION','DISMISSAL_REPLACEMENT') then p_assist end,event_type$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.discipline_validate_events(uuid,uuid,uuid)'::regprocedure AND md5(prosrc)='64a4f63a53d75b27d55df6ceff98038a';
 IF length(def)-length(replace(def,$old$unnest(array[e.participant_id,e.assist_participant_id,e.incoming_participant_id])$old$,''))<>length($old$unnest(array[e.participant_id,e.assist_participant_id,e.incoming_participant_id])$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$unnest(array[e.participant_id,e.assist_participant_id,e.incoming_participant_id])$old$,$new$unnest(array[case when e.event_type<>'DISMISSAL_REPLACEMENT' then e.participant_id end,e.assist_participant_id,e.incoming_participant_id])$new$);
 SELECT pg_get_functiondef(oid) INTO STRICT def FROM pg_proc WHERE oid='gasbola_private.discipline_validate_events(uuid,uuid,uuid)'::regprocedure;
 IF length(def)-length(replace(def,$old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','SUBSTITUTION')$old$,''))<>length($old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','SUBSTITUTION')$old$) THEN RAISE EXCEPTION 'DISMISSAL_REPLACEMENT_BASELINE_MISMATCH'; END IF;
 EXECUTE replace(def,$old$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','SUBSTITUTION')$old$,$new$e.event_type IN ('GOAL','OWN_GOAL','SAVE','ASSIST','SUBSTITUTION','DISMISSAL_REPLACEMENT')$new$);
END $migration$;
COMMIT;
