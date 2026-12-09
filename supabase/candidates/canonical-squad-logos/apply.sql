-- Bounded squad identity thumbnails; one canonical slot through draft and official draw.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.squad_logo_slots(
 club_id uuid NOT NULL REFERENCES public.clubs(id),
 parent_kind text NOT NULL CHECK(parent_kind IN ('S','D','C')),
 parent_id uuid NOT NULL,
 season_id uuid, agenda_id uuid, competition_id uuid,
 slot integer NOT NULL CHECK(slot BETWEEN 1 AND 8),
 revision integer NOT NULL CHECK(revision>0),
 jpeg bytea CHECK(jpeg IS NULL OR (octet_length(jpeg) BETWEEN 20 AND 40000 AND substring(jpeg from 1 for 2)=decode('ffd8','hex') AND substring(jpeg from octet_length(jpeg)-1 for 2)=decode('ffd9','hex'))),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,parent_kind,parent_id,slot),
 FOREIGN KEY(club_id,season_id) REFERENCES public.club_seasons(club_id,id),
 FOREIGN KEY(club_id,agenda_id) REFERENCES public.club_agendas(club_id,id),
 FOREIGN KEY(club_id,competition_id) REFERENCES public.club_competitions(club_id,id),
 CHECK(num_nonnulls(season_id,agenda_id,competition_id)=1 AND
 ((parent_kind='S' AND season_id IS NOT NULL AND season_id=parent_id) OR
 (parent_kind='D' AND agenda_id IS NOT NULL AND agenda_id=parent_id) OR
 (parent_kind='C' AND competition_id IS NOT NULL AND competition_id=parent_id)))
);
ALTER TABLE gasbola_private.squad_logo_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.squad_logo_slots FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.squad_logo_target(p_kind text,p_parent uuid,p_team text,p_write boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); cid uuid; src uuid:=p_parent; k text:=p_kind; s integer; max_teams integer; c public.club_competitions%ROWTYPE; eligible boolean; current_day date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('S','D','C') OR p_parent IS NULL OR p_team IS NULL OR p_write IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_kind='S' THEN SELECT t.club_id INTO cid FROM public.club_seasons t WHERE t.id=p_parent;
 ELSIF p_kind='D' THEN SELECT t.club_id INTO cid FROM public.club_agendas t WHERE t.id=p_parent;
 ELSE SELECT t.club_id INTO cid FROM public.club_competitions t WHERE t.id=p_parent;END IF;
 IF cid IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_write THEN
  PERFORM gasbola_private.assert_regular_write_actor();
  PERFORM 1 FROM public.clubs cl WHERE cl.id=cid AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.club_memberships m WHERE m.club_id=cid AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','MATCH_ADMIN') FOR SHARE;
 ELSE
  PERFORM 1 FROM public.clubs cl JOIN public.club_memberships m ON m.club_id=cl.id WHERE cl.id=cid AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR' AND m.user_id=actor AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_kind IN ('S','D') THEN
  IF p_team !~ '^T[1-8]$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  s:=substring(p_team from 2)::integer;
  IF p_kind='S' THEN
   SELECT t.plan_teams,(t.archived_at IS NULL AND t.cancelled_at IS NULL AND t.ends_on>=current_day) INTO max_teams,eligible FROM public.club_seasons t WHERE t.club_id=cid AND t.id=p_parent;
  ELSE
   SELECT t.plan_teams,(t.kind='INTERNAL_MATCH' AND t.status='OPEN' AND t.archived_at IS NULL AND (t.starts_at at time zone 'Asia/Jakarta')::date>=current_day) INTO max_teams,eligible FROM public.club_agendas t WHERE t.club_id=cid AND t.id=p_parent;
  END IF;
  IF max_teams IS NULL OR s>max_teams THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_write AND (eligible IS NOT TRUE OR EXISTS(SELECT 1 FROM public.club_competitions x WHERE x.club_id=cid AND ((p_kind='S' AND x.season_id=p_parent) OR (p_kind='D' AND x.agenda_id=p_parent)))) THEN RAISE EXCEPTION 'SCHEDULE_LOCKED' USING ERRCODE='55000';END IF;
 ELSE
  IF p_team !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  SELECT * INTO c FROM public.club_competitions x WHERE x.club_id=cid AND x.id=p_parent;
  SELECT t.team_slot INTO s FROM public.competition_teams t WHERE t.club_id=cid AND t.competition_id=p_parent AND t.id=p_team::uuid;
  IF s IS NULL OR s NOT BETWEEN 1 AND 8 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_write AND (NOT EXISTS(SELECT 1 FROM public.match_fixtures f WHERE f.club_id=cid AND f.competition_id=p_parent)
   OR EXISTS(SELECT 1 FROM public.match_fixtures f WHERE f.club_id=cid AND f.competition_id=p_parent AND (f.status<>'SCHEDULED' OR f.clock_end_at IS NOT NULL OR f.finalized_at IS NOT NULL OR (f.starts_at at time zone 'Asia/Jakarta')::date<current_day OR (f.clock_remaining_ms IS NOT NULL AND f.clock_remaining_ms<>c.duration_minutes::bigint*60000)))
   OR EXISTS(SELECT 1 FROM public.match_events e WHERE e.club_id=cid AND e.competition_id=p_parent)
   OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.club_id=cid AND ar.payload->>'competition'=p_parent::text AND ar.payload->>'action' IN ('MATCH_START','MATCH_PAUSE','MATCH_RESET','MATCH_FINISH','MATCH_REOPEN'))
   OR EXISTS(SELECT 1 FROM public.club_seasons t WHERE t.club_id=cid AND t.id=c.season_id AND (t.archived_at IS NOT NULL OR t.cancelled_at IS NOT NULL))) THEN RAISE EXCEPTION 'SCHEDULE_LOCKED' USING ERRCODE='55000';END IF;
  IF c.season_id IS NOT NULL THEN k:='S';src:=c.season_id;ELSIF c.agenda_id IS NOT NULL THEN k:='D';src:=c.agenda_id;END IF;
 END IF;
 RETURN jsonb_build_object('clubId',cid,'parentKind',k,'parentId',src,'slot',s);
END $$;
CREATE FUNCTION gasbola_private.squad_logo_read(p_kind text,p_parent uuid,p_team text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t jsonb:=gasbola_private.squad_logo_target(p_kind,p_parent,p_team,false); r gasbola_private.squad_logo_slots%ROWTYPE;
BEGIN
 SELECT * INTO r FROM gasbola_private.squad_logo_slots x WHERE x.club_id=(t->>'clubId')::uuid AND x.parent_kind=t->>'parentKind' AND x.parent_id=(t->>'parentId')::uuid AND x.slot=(t->>'slot')::integer;
 RETURN t||jsonb_build_object('contract','GASBOLA_SQUAD_LOGO_V1','subject',p_kind||'|'||p_parent::text||'|'||p_team,'revision',coalesce(r.revision,0),'jpeg',replace(encode(r.jpeg,'base64'),chr(10),''));
END $$;
CREATE FUNCTION gasbola_private.squad_logo_write(p_kind text,p_parent uuid,p_team text,p_revision integer,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t jsonb:=gasbola_private.squad_logo_target(p_kind,p_parent,p_team,true); r gasbola_private.squad_logo_slots%ROWTYPE; body bytea; cid uuid:=(t->>'clubId')::uuid; k text:=t->>'parentKind'; src uuid:=(t->>'parentId')::uuid; s integer:=(t->>'slot')::integer;
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_jpeg IS NOT NULL THEN
  IF char_length(p_jpeg) NOT BETWEEN 28 AND 53336 OR p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023';END IF;
  body:=decode(p_jpeg,'base64');
  IF octet_length(body) NOT BETWEEN 20 AND 40000 OR substring(body from 1 for 2)<>decode('ffd8','hex') OR substring(body from octet_length(body)-1 for 2)<>decode('ffd9','hex') OR replace(encode(body,'base64'),chr(10),'')<>p_jpeg THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023';END IF;
 END IF;
 SELECT * INTO r FROM gasbola_private.squad_logo_slots x WHERE x.club_id=cid AND x.parent_kind=k AND x.parent_id=src AND x.slot=s FOR UPDATE;
 IF coalesce(r.revision,0)<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 INSERT INTO gasbola_private.squad_logo_slots(club_id,parent_kind,parent_id,season_id,agenda_id,competition_id,slot,revision,jpeg)
 VALUES(cid,k,src,CASE WHEN k='S' THEN src END,CASE WHEN k='D' THEN src END,CASE WHEN k='C' THEN src END,s,p_revision+1,body)
 ON CONFLICT(club_id,parent_kind,parent_id,slot) DO UPDATE SET revision=excluded.revision,jpeg=excluded.jpeg,updated_at=clock_timestamp() RETURNING * INTO r;
 RETURN t||jsonb_build_object('contract','GASBOLA_SQUAD_LOGO_V1','subject',p_kind||'|'||p_parent::text||'|'||p_team,'revision',r.revision,'jpeg',replace(encode(r.jpeg,'base64'),chr(10),''));
END $$;
CREATE FUNCTION public.get_squad_logo(p_kind text,p_parent uuid,p_team text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.squad_logo_read(p_kind,p_parent,p_team) $$;
CREATE FUNCTION public.save_squad_logo(p_kind text,p_parent uuid,p_team text,p_revision integer,p_jpeg text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.squad_logo_write(p_kind,p_parent,p_team,p_revision,p_jpeg) $$;
REVOKE ALL ON FUNCTION gasbola_private.squad_logo_target(text,uuid,text,boolean),gasbola_private.squad_logo_read(text,uuid,text),gasbola_private.squad_logo_write(text,uuid,text,integer,text),public.get_squad_logo(text,uuid,text),public.save_squad_logo(text,uuid,text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.squad_logo_read(text,uuid,text),gasbola_private.squad_logo_write(text,uuid,text,integer,text),public.get_squad_logo(text,uuid,text),public.save_squad_logo(text,uuid,text,integer,text) TO authenticated;
COMMIT;
