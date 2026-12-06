-- F-01 candidate: creation only. Not an applied migration.
-- Reuse existing authorized transactions and the canonical request receipt.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE FUNCTION gasbola_private.create_internal_game_atomic(
 p_request uuid, p_starts_at timestamptz, p_venue text, p_capacity integer,
 p_goalkeeper_capacity integer, p_waitlist_enabled boolean,
 p_player_fee integer, p_goalkeeper_fee integer,
 p_teams integer, p_duration integer, p_count integer, p_format text,
 p_legs integer, p_preparation jsonb, p_club uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
 actor uuid := auth.uid();
 prior gasbola_private.attendance_requests%ROWTYPE;
 payload jsonb;
 core_result jsonb;
 plan_result jsonb;
 outcome jsonb;
 fmt text := CASE WHEN p_format = 'CUSTOM' THEN '' ELSE p_format END;
BEGIN
 IF actor IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false') = 'true' THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 IF p_request IS NULL OR p_club IS NULL OR p_teams IS NULL OR
    p_duration IS NULL OR p_count IS NULL OR fmt IS NULL OR p_legs IS NULL OR
    (p_preparation IS NOT NULL AND octet_length(p_preparation::text)>4096) THEN
  RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
 END IF;
 PERFORM 1 FROM public.clubs WHERE id=p_club AND status='APPROVED'
   AND workspace_kind='REGULAR' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.club_memberships WHERE club_id=p_club AND user_id=actor
   AND status='APPROVED' AND role IN ('OWNER','MATCH_ADMIN') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;

 payload := jsonb_build_object('action','CREATE_INTERNAL_GAME_ATOMIC',
   'club',p_club,'agenda',p_request,'starts_at',p_starts_at,'venue',p_venue,
   'capacity',p_capacity,'gk',p_goalkeeper_capacity,'waitlist',p_waitlist_enabled,
   'player_fee',p_player_fee,'goalkeeper_fee',p_goalkeeper_fee,
   'teams',p_teams,'duration',p_duration,'count',p_count,'format',fmt,
   'legs',p_legs,'preparation',p_preparation);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload)
 VALUES(actor,p_request,p_club,payload) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN
  SELECT * INTO STRICT prior FROM gasbola_private.attendance_requests
    WHERE actor_id=actor AND request_id=p_request;
  IF prior.payload IS DISTINCT FROM payload OR prior.result IS NULL THEN
   RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';
  END IF;
  RETURN prior.result;
 END IF;

 -- Distinct internal receipts; all three receipts and agenda updates commit together.
 -- No exception handler: failure in either existing transaction aborts the entire RPC.
 core_result := gasbola_private.save_agenda(p_club,p_request,-1,
   gen_random_uuid(),'INTERNAL_MATCH',p_starts_at,p_venue,p_capacity,
   p_goalkeeper_capacity,p_waitlist_enabled,p_player_fee,p_goalkeeper_fee,NULL,NULL);
 plan_result := gasbola_private.save_agenda_plan(p_club,p_request,
   (core_result->>'revision')::bigint,gen_random_uuid(),p_teams,p_duration,
   p_count,fmt,p_legs,p_preparation);
 outcome := core_result || plan_result;
 UPDATE gasbola_private.attendance_requests SET result=outcome
 WHERE actor_id=actor AND request_id=p_request;
 RETURN outcome;
END $$;
REVOKE ALL ON FUNCTION gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) TO authenticated;

CREATE FUNCTION public.create_club_internal_game_atomic(
 p_request uuid, p_starts_at timestamptz, p_venue text, p_capacity integer,
 p_goalkeeper_capacity integer, p_waitlist_enabled boolean,
 p_player_fee integer, p_goalkeeper_fee integer,
 p_teams integer, p_duration integer, p_count integer, p_format text,
 p_legs integer, p_preparation jsonb, p_club uuid)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
 SELECT gasbola_private.create_internal_game_atomic(p_request,p_starts_at,p_venue,
 p_capacity,p_goalkeeper_capacity,p_waitlist_enabled,p_player_fee,p_goalkeeper_fee,
 p_teams,p_duration,p_count,p_format,p_legs,p_preparation,p_club);
$$;
REVOKE ALL ON FUNCTION public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) TO authenticated;
-- Atomic creation of season plus its league plan, using existing server checks.
CREATE FUNCTION gasbola_private.create_season_atomic(p_club uuid,p_request uuid,p_name text,p_start date,p_end date,p_capacity integer,
 p_open boolean,p_reg_start date,p_reg_end date,p_gk integer,p_teams integer,p_duration integer,
 p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior gasbola_private.attendance_requests%ROWTYPE;
 payload jsonb; core_result jsonb; plan_result jsonb; outcome jsonb;
 fmt text:=CASE WHEN p_format='CUSTOM' THEN '' ELSE p_format END;
BEGIN
 IF actor IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false')='true' THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 IF p_request IS NULL OR p_club IS NULL OR p_teams IS NULL OR p_duration IS NULL
    OR p_count IS NULL OR fmt IS NULL OR p_legs IS NULL OR p_days IS NULL OR p_venue IS NULL
    OR octet_length(p_days::text)>4096 OR octet_length(p_preparation::text)>4096 THEN
  RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
 END IF;
 -- Match save_season lock order; do not acquire a share lock before upgrading it.
 PERFORM 1 FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.club_memberships WHERE club_id=p_club AND user_id=actor
   AND status='APPROVED' AND role IN ('OWNER','MATCH_ADMIN') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 payload:=jsonb_build_object('action','CREATE_SEASON_ATOMIC','club',p_club,'season',p_request,
 'name',p_name,'start',p_start,'end',p_end,'capacity',p_capacity,'open',p_open,
 'reg_start',p_reg_start,'reg_end',p_reg_end,'gk',p_gk,'teams',p_teams,'duration',p_duration,
 'count',p_count,'format',fmt,'legs',p_legs,'days',p_days,'venue',p_venue,'preparation',p_preparation);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload)
 VALUES(actor,p_request,p_club,payload) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN
  SELECT * INTO STRICT prior FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request;
  IF prior.payload IS DISTINCT FROM payload OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN prior.result;
 END IF;
 core_result:=gasbola_private.save_season(p_club,p_request,gen_random_uuid(),-1,p_name,p_start,p_end,p_capacity,p_open,p_reg_start,p_reg_end,p_gk,'');
 plan_result:=gasbola_private.save_season_plan(p_club,p_request,gen_random_uuid(),(core_result->>'revision')::bigint,p_teams,p_duration,p_count,fmt,p_legs,p_days,p_venue,p_preparation);
 outcome:=core_result||plan_result;
 UPDATE gasbola_private.attendance_requests SET result=outcome WHERE actor_id=actor AND request_id=p_request;
 RETURN outcome;
END $$;
REVOKE ALL ON FUNCTION gasbola_private.create_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.create_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) TO authenticated;
CREATE FUNCTION public.create_club_season_atomic(p_club uuid,p_request uuid,p_name text,p_start date,p_end date,p_capacity integer,
 p_open boolean,p_reg_start date,p_reg_end date,p_gk integer,p_teams integer,p_duration integer,
 p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT gasbola_private.create_season_atomic(p_club,p_request,p_name,p_start,p_end,p_capacity,p_open,p_reg_start,p_reg_end,p_gk,p_teams,p_duration,p_count,p_format,p_legs,p_days,p_venue,p_preparation);
$$;
REVOKE ALL ON FUNCTION public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) TO authenticated;
-- Atomic internal agenda edit: core and plan validated together by the existing trigger.
-- Core revision/occupancy/locking checks are kept identical to save_agenda.
CREATE FUNCTION gasbola_private.edit_internal_game_atomic(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); m public.club_memberships%rowtype; ag public.club_agendas%rowtype;
 prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb;
 occupied integer; keepers integer; v_venue text:=btrim(p_venue); fmt text:=CASE WHEN p_format='CUSTOM' THEN '' ELSE p_format END;
BEGIN
 IF actor IS NULL OR coalesce(auth.jwt()->>'is_anonymous','false')='true' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_club IS NULL OR p_agenda IS NULL OR p_request IS NULL OR p_expected_revision IS NULL OR p_expected_revision<0 OR
 p_starts_at IS NULL OR NOT isfinite(p_starts_at) OR v_venue IS NULL OR char_length(v_venue) NOT BETWEEN 1 AND 160 OR
 p_capacity IS NULL OR p_capacity NOT BETWEEN 2 AND 100 OR (p_goalkeeper_capacity IS NOT NULL AND p_goalkeeper_capacity NOT BETWEEN 0 AND p_capacity) OR
 p_waitlist_enabled IS NULL OR p_player_fee IS NULL OR p_player_fee NOT BETWEEN 0 AND 10000000 OR
 p_goalkeeper_fee IS NULL OR p_goalkeeper_fee NOT BETWEEN 0 AND 10000000 OR octet_length(p_preparation::text)>4096
 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED' FOR SHARE;
 IF NOT FOUND OR m.role NOT IN ('OWNER','MATCH_ADMIN') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO ag FROM public.club_agendas WHERE club_id=p_club AND id=p_agenda FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 payload:=jsonb_build_object('action','EDIT_INTERNAL_GAME_ATOMIC','club',p_club,'agenda',p_agenda,'revision',p_expected_revision,
 'starts_at',p_starts_at,'venue',v_venue,'capacity',p_capacity,'gk',p_goalkeeper_capacity,'waitlist',p_waitlist_enabled,
 'player_fee',p_player_fee,'goalkeeper_fee',p_goalkeeper_fee,'teams',p_teams,'duration',p_duration,'count',p_count,'format',fmt,'legs',p_legs,'preparation',p_preparation);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload)
 VALUES(actor,p_request,p_club,payload) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN
  SELECT * INTO STRICT prior FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request;
  IF prior.payload IS DISTINCT FROM payload OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN prior.result;
 END IF;
 IF ag.revision<>p_expected_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
 IF ag.status<>'OPEN' OR ag.archived_at IS NOT NULL OR ag.kind<>'INTERNAL_MATCH'
 OR (ag.starts_at AT TIME ZONE 'Asia/Jakarta')::date<(statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date
 OR (p_starts_at AT TIME ZONE 'Asia/Jakarta')::date<(statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date
 THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='55000'; END IF;
 IF EXISTS(SELECT 1 FROM public.club_competitions WHERE club_id=p_club AND agenda_id=p_agenda)
 OR EXISTS(SELECT 1 FROM public.external_match_results WHERE club_id=p_club AND agenda_id=p_agenda)
 OR EXISTS(SELECT 1 FROM public.match_fixtures WHERE club_id=p_club AND starts_at=ag.starts_at)
 THEN RAISE EXCEPTION 'SCHEDULE_LOCKED' USING ERRCODE='55000'; END IF;
 SELECT count(*),count(*) FILTER(WHERE pos='GK') INTO occupied,keepers FROM (
 SELECT coalesce(a.position,pl.position) AS pos FROM public.agenda_attendance a JOIN public.club_players pl ON (pl.club_id,pl.id)=(a.club_id,a.player_id) WHERE a.club_id=p_club AND a.agenda_id=p_agenda AND a.status='PRESENT'
 UNION ALL SELECT g.position FROM public.agenda_guests g WHERE g.club_id=p_club AND g.agenda_id=p_agenda AND g.status='APPROVED'
 ) slots;
 IF occupied>p_capacity OR ag.guest_capacity>p_capacity OR (p_goalkeeper_capacity IS NOT NULL AND (keepers>p_goalkeeper_capacity OR occupied-keepers>p_capacity-p_goalkeeper_capacity))
 THEN RAISE EXCEPTION 'RSVP_FULL' USING ERRCODE='55000'; END IF;
 IF NOT p_waitlist_enabled AND EXISTS(SELECT 1 FROM public.agenda_attendance WHERE club_id=p_club AND agenda_id=p_agenda AND status='WAITING')
 THEN RAISE EXCEPTION 'WAITLIST_NOT_EMPTY' USING ERRCODE='55000'; END IF;
 IF EXISTS(SELECT 1 FROM public.formation_drafts WHERE club_id=p_club AND agenda_id=p_agenda
 AND (p_teams IS NULL OR team_slot>p_teams OR (ag.team_preparation->'playersPerTeam') IS DISTINCT FROM (p_preparation->'playersPerTeam')))
 THEN RAISE EXCEPTION 'DRAFT_RECONCILIATION_REQUIRED' USING ERRCODE='55000'; END IF;
 UPDATE public.club_agendas SET starts_at=p_starts_at,venue=v_venue,capacity=p_capacity,
 goalkeeper_capacity=p_goalkeeper_capacity,waitlist_enabled=p_waitlist_enabled,player_fee_idr=p_player_fee,goalkeeper_fee_idr=p_goalkeeper_fee,
 plan_teams=p_teams,plan_duration_minutes=p_duration,plan_match_count=p_count,plan_format=fmt,plan_legs=p_legs,team_preparation=p_preparation,revision=revision+1
 WHERE club_id=p_club AND id=p_agenda RETURNING * INTO ag;
 IF p_waitlist_enabled THEN PERFORM gasbola_private.attendance_promote(p_club,p_agenda,p_capacity,p_goalkeeper_capacity,actor,p_request); END IF;
 outcome:=jsonb_build_object('agenda_id',ag.id,'status',ag.status,'revision',ag.revision,'capacity',ag.capacity,
 'teams',ag.plan_teams,'duration',ag.plan_duration_minutes,'count',ag.plan_match_count,'format',ag.plan_format,'legs',ag.plan_legs,'preparation',ag.team_preparation);
 UPDATE gasbola_private.attendance_requests SET result=outcome WHERE actor_id=actor AND request_id=p_request;
 RETURN outcome;
END $$;
REVOKE ALL ON FUNCTION gasbola_private.edit_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.edit_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) TO authenticated;
CREATE FUNCTION public.edit_club_internal_game_atomic(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 SELECT gasbola_private.edit_internal_game_atomic(p_club,p_agenda,p_expected_revision,p_request,p_starts_at,p_venue,p_capacity,p_goalkeeper_capacity,p_waitlist_enabled,p_player_fee,p_goalkeeper_fee,p_teams,p_duration,p_count,p_format,p_legs,p_preparation);
$$;
REVOKE ALL ON FUNCTION public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) TO authenticated;
-- Candidate only. Do not install until isolated authorization and recovery tests pass.
-- The exact request UUID belongs to the current authenticated actor, never a supplied user.
-- A positive receipt is evidence of commit; absence is NOT evidence of rollback.
create function gasbola_private.original_request_status(p_request uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $body$
declare
 actor uuid:=gasbola_private.workspace_read_actor();
 total_count bigint;
 confirmed_count bigint;
 extension_total bigint;
 extension_confirmed bigint;
begin
 if p_request is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select count(*), count(*) filter (where s.confirmed) into total_count,confirmed_count
 from (
  select (jsonb_typeof(r.result)='object') as confirmed
  from gasbola_private.identity_requests r where r.actor_id=actor and r.request_id=p_request
  union all
  select (jsonb_typeof(r.result)='object')
  from gasbola_private.attendance_requests r where r.actor_id=actor and r.request_id=p_request
  union all
  select (jsonb_typeof(r.result)='object')
  from gasbola_private.finance_requests r where r.actor_id=actor and r.request_id=p_request
 ) s;
 -- The optional extension is not installed on all environments. Fixed SQL, bound actor/request only.
 if to_regclass('gasbola_private.original_extension_requests') is not null then
  execute 'select count(*), count(*) filter(where jsonb_typeof(r.result)=''object'') from gasbola_private.original_extension_requests r where r.actor_id=$1 and r.request_id=$2'
   into extension_total,extension_confirmed using actor,p_request;
  total_count:=total_count+extension_total;confirmed_count:=confirmed_count+extension_confirmed;
 end if;
 return jsonb_build_object('contract','GASBOLA_ORIGINAL_REQUEST_STATUS_V1','requestId',p_request,
 'status',case when total_count=1 and confirmed_count=1 then 'COMMITTED' when total_count>1 then 'AMBIGUOUS' else 'UNKNOWN' end);
end
$body$;
revoke all on function gasbola_private.original_request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.original_request_status(uuid) to authenticated;
create function public.get_original_request_status(p_request uuid)
returns jsonb language sql stable security invoker set search_path=''
as $body$ select gasbola_private.original_request_status(p_request) $body$;
revoke all on function public.get_original_request_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_original_request_status(uuid) to authenticated;

COMMIT;
