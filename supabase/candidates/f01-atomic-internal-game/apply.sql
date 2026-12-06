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
COMMIT;
