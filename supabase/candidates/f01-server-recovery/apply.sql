-- Candidate only. Install after all three atomic RPCs, never in live without approval.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE IF NOT EXISTS gasbola_private.matchday_recovery_journal(
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 request_id uuid NOT NULL,
 club_id uuid NOT NULL REFERENCES public.clubs(id),
 rpc_name text NOT NULL CHECK(rpc_name IN ('create_club_internal_game_atomic','create_club_season_atomic','edit_club_internal_game_atomic')),
 args_sha256 bytea NOT NULL CHECK(octet_length(args_sha256)=32),
 status text NOT NULL CHECK(status IN ('PENDING','COMMITTED','CANCELLED','FAILED')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS matchday_recovery_one_pending ON gasbola_private.matchday_recovery_journal(actor_id) WHERE status='PENDING';
ALTER TABLE gasbola_private.matchday_recovery_journal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.matchday_recovery_journal FROM PUBLIC,anon,authenticated,service_role;
-- No result payload, name, venue, or request body is returned or stored in the journal.
CREATE FUNCTION gasbola_private.matchday_recovery_view(j gasbola_private.matchday_recovery_journal) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $body$
 SELECT jsonb_build_object('contract','GASBOLA_MATCHDAY_RECOVERY_V1','requestId',j.request_id,'status',coalesce(j.status,'NONE'),'operation',j.rpc_name)
$body$;
REVOKE ALL ON FUNCTION gasbola_private.matchday_recovery_view(gasbola_private.matchday_recovery_journal) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.matchday_recovery_validate(p_rpc text,p_args jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); keys text[]; c uuid; req uuid;
BEGIN
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR octet_length(p_args::text)>16384 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 CASE p_rpc
  WHEN 'create_club_internal_game_atomic' THEN keys:=ARRAY['p_request','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee','p_teams','p_duration','p_count','p_format','p_legs','p_preparation','p_club'];
  WHEN 'create_club_season_atomic' THEN keys:=ARRAY['p_club','p_request','p_name','p_start','p_end','p_capacity','p_open','p_reg_start','p_reg_end','p_gk','p_teams','p_duration','p_count','p_format','p_legs','p_days','p_venue','p_preparation'];
  WHEN 'edit_club_internal_game_atomic' THEN keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee','p_teams','p_duration','p_count','p_format','p_legs','p_preparation'];
  ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
 END CASE;
 IF NOT(p_args ?& keys) OR (p_args-keys)<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 c:=(p_args->>'p_club')::uuid;req:=(p_args->>'p_request')::uuid;
 IF c IS NULL OR req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','MATCH_ADMIN') AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.matchday_recovery_validate(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.matchday_recovery_reserve(p_rpc text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.matchday_recovery_validate(p_rpc,p_args); req uuid:=(p_args->>'p_request')::uuid; c uuid:=(p_args->>'p_club')::uuid; digest bytea:=sha256(convert_to(p_args::text,'UTF8')); j gasbola_private.matchday_recovery_journal%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text,781490));
 SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor AND request_id=req FOR UPDATE;
 IF FOUND THEN
  IF j.rpc_name<>p_rpc OR j.args_sha256<>digest THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN gasbola_private.matchday_recovery_view(j);
 END IF;
 SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor AND status='PENDING' FOR UPDATE;
 IF FOUND THEN RETURN gasbola_private.matchday_recovery_view(j); END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=req) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 INSERT INTO gasbola_private.matchday_recovery_journal(actor_id,request_id,club_id,rpc_name,args_sha256,status) VALUES(actor,req,c,p_rpc,digest,'PENDING') RETURNING * INTO j;
 RETURN gasbola_private.matchday_recovery_view(j);
END $body$;
CREATE FUNCTION gasbola_private.matchday_recovery_execute(p_rpc text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.matchday_recovery_validate(p_rpc,p_args); req uuid:=(p_args->>'p_request')::uuid; j gasbola_private.matchday_recovery_journal%ROWTYPE; result jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text,781490));
 SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor AND request_id=req FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'RECOVERY_RESERVATION_REQUIRED' USING ERRCODE='55000'; END IF;
 IF j.rpc_name<>p_rpc OR j.args_sha256<>sha256(convert_to(p_args::text,'UTF8')) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 IF j.status<>'PENDING' THEN RETURN gasbola_private.matchday_recovery_view(j); END IF;
 -- The fenced execution and journal commit are one database transaction.
 -- A recognized domain failure rolls back the inner subtransaction. Unexpected errors leave PENDING.
 BEGIN
  CASE p_rpc
   WHEN 'create_club_internal_game_atomic' THEN SELECT public.create_club_internal_game_atomic(a.p_request,a.p_starts_at,a.p_venue,a.p_capacity,a.p_goalkeeper_capacity,a.p_waitlist_enabled,a.p_player_fee,a.p_goalkeeper_fee,a.p_teams,a.p_duration,a.p_count,a.p_format,a.p_legs,a.p_preparation,a.p_club) INTO result FROM jsonb_to_record(p_args) AS a(p_request uuid,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb,p_club uuid);
   WHEN 'create_club_season_atomic' THEN SELECT public.create_club_season_atomic(a.p_club,a.p_request,a.p_name,a.p_start,a.p_end,a.p_capacity,a.p_open,a.p_reg_start,a.p_reg_end,a.p_gk,a.p_teams,a.p_duration,a.p_count,a.p_format,a.p_legs,a.p_days,a.p_venue,a.p_preparation) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_request uuid,p_name text,p_start date,p_end date,p_capacity integer,p_open boolean,p_reg_start date,p_reg_end date,p_gk integer,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb);
   WHEN 'edit_club_internal_game_atomic' THEN SELECT public.edit_club_internal_game_atomic(a.p_club,a.p_agenda,a.p_expected_revision,a.p_request,a.p_starts_at,a.p_venue,a.p_capacity,a.p_goalkeeper_capacity,a.p_waitlist_enabled,a.p_player_fee,a.p_goalkeeper_fee,a.p_teams,a.p_duration,a.p_count,a.p_format,a.p_legs,a.p_preparation) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb);
   ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
  END CASE;
  IF jsonb_typeof(result) IS DISTINCT FROM 'object' OR NOT EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=req AND jsonb_typeof(ar.result)='object') THEN
   RAISE EXCEPTION 'RECOVERY_RECEIPT_MISSING' USING ERRCODE='XX000';
  END IF;
  UPDATE gasbola_private.matchday_recovery_journal SET status='COMMITTED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 EXCEPTION WHEN invalid_parameter_value OR insufficient_privilege OR object_not_in_prerequisite_state OR serialization_failure OR integrity_constraint_violation THEN
  UPDATE gasbola_private.matchday_recovery_journal SET status='FAILED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 END;
 RETURN gasbola_private.matchday_recovery_view(j);
END $body$;
CREATE FUNCTION gasbola_private.matchday_recovery_inspect(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); j gasbola_private.matchday_recovery_journal%ROWTYPE;
BEGIN
 IF p_request IS NULL THEN
  SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor ORDER BY (status='PENDING') DESC,created_at DESC,request_id DESC LIMIT 1;
 ELSE
  SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor AND request_id=p_request;
 END IF;
 RETURN gasbola_private.matchday_recovery_view(j);
END $body$;
CREATE FUNCTION gasbola_private.matchday_recovery_cancel(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); j gasbola_private.matchday_recovery_journal%ROWTYPE;
BEGIN
 IF p_request IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text,781490));
 SELECT * INTO j FROM gasbola_private.matchday_recovery_journal WHERE actor_id=actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND THEN RETURN gasbola_private.matchday_recovery_view(j); END IF;
 IF j.status='PENDING' THEN
  -- Never declare rollback when a positive receipt already exists (e.g. pre-install history).
  IF EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request) THEN
   RAISE EXCEPTION 'RECOVERY_RECEIPT_REVIEW' USING ERRCODE='55000';
  END IF;
  UPDATE gasbola_private.matchday_recovery_journal SET status='CANCELLED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=p_request RETURNING * INTO j;
 END IF;
 RETURN gasbola_private.matchday_recovery_view(j);
END $body$;
CREATE FUNCTION public.matchday_recovery_reserve(p_rpc text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.matchday_recovery_reserve(p_rpc,p_args) $body$;
REVOKE ALL ON FUNCTION public.matchday_recovery_reserve(text,jsonb),gasbola_private.matchday_recovery_reserve(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.matchday_recovery_reserve(text,jsonb),gasbola_private.matchday_recovery_reserve(text,jsonb) TO authenticated;
CREATE FUNCTION public.matchday_recovery_execute(p_rpc text,p_args jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.matchday_recovery_execute(p_rpc,p_args) $body$;
REVOKE ALL ON FUNCTION public.matchday_recovery_execute(text,jsonb),gasbola_private.matchday_recovery_execute(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.matchday_recovery_execute(text,jsonb),gasbola_private.matchday_recovery_execute(text,jsonb) TO authenticated;
CREATE FUNCTION public.matchday_recovery_inspect(p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.matchday_recovery_inspect(p_request) $body$;
REVOKE ALL ON FUNCTION public.matchday_recovery_inspect(uuid),gasbola_private.matchday_recovery_inspect(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.matchday_recovery_inspect(uuid),gasbola_private.matchday_recovery_inspect(uuid) TO authenticated;
CREATE FUNCTION public.matchday_recovery_cancel(p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.matchday_recovery_cancel(p_request) $body$;
REVOKE ALL ON FUNCTION public.matchday_recovery_cancel(uuid),gasbola_private.matchday_recovery_cancel(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.matchday_recovery_cancel(uuid),gasbola_private.matchday_recovery_cancel(uuid) TO authenticated;
-- Fencing only works if the three direct atomic entry points cannot be invoked by clients.
REVOKE EXECUTE ON FUNCTION public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid),
 gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid),
 public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb),
 gasbola_private.create_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb),
 public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb),
 gasbola_private.edit_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
