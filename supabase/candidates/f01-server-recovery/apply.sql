-- Candidate only. Install after all three atomic RPCs, never in live without approval.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE IF NOT EXISTS gasbola_private.matchday_recovery_journal(
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 request_id uuid NOT NULL,
 club_id uuid REFERENCES public.clubs(id),
 rpc_name text NOT NULL CHECK(rpc_name IN ('create_club_internal_game_atomic','create_club_season_atomic','edit_club_internal_game_atomic','save_my_profile','manage_club_manual_roster','set_agenda_attendance','set_agenda_state','set_club_season_state','manage_club_season_entry','manage_club_season_absence','add_manual_player_to_club_season','save_club_agenda','save_club_season','manage_club_matchday','finalize_club_match','edit_club_competition_teams','edit_club_fixture_schedule','save_club_agenda_plan','save_club_season_plan','manage_club_formation_draft','generate_club_competition','manage_club_fixture_replacement','record_club_external_match','set_club_session_motm')),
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
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); keys text[]; required_keys text[]; c uuid; req uuid;
BEGIN
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR octet_length(p_args::text)>16384 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 CASE p_rpc
  WHEN 'create_club_internal_game_atomic' THEN keys:=ARRAY['p_request','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee','p_teams','p_duration','p_count','p_format','p_legs','p_preparation','p_club'];
  WHEN 'create_club_season_atomic' THEN keys:=ARRAY['p_club','p_request','p_name','p_start','p_end','p_capacity','p_open','p_reg_start','p_reg_end','p_gk','p_teams','p_duration','p_count','p_format','p_legs','p_days','p_venue','p_preparation'];
  WHEN 'edit_club_internal_game_atomic' THEN keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee','p_teams','p_duration','p_count','p_format','p_legs','p_preparation'];
  WHEN 'add_manual_player_to_club_season' THEN keys:=ARRAY['p_club','p_season','p_player','p_request','p_revision','p_name','p_position','p_reason']; required_keys:=ARRAY['p_club','p_season','p_player','p_request','p_revision','p_name','p_position','p_reason'];
  WHEN 'edit_club_competition_teams' THEN keys:=ARRAY['p_club','p_competition','p_request','p_revision','p_action','p_teams','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_request','p_revision','p_action','p_teams','p_reason'];
  WHEN 'edit_club_fixture_schedule' THEN keys:=ARRAY['p_club','p_competition','p_request','p_revision','p_action','p_fixture','p_start','p_other','p_home','p_away','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_request','p_revision','p_action','p_fixture'];
  WHEN 'finalize_club_match' THEN keys:=ARRAY['p_club','p_competition','p_fixture','p_request','p_revision','p_action','p_played','p_motm','p_keepers','p_goals','p_assists','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_fixture','p_request','p_revision','p_action'];
  WHEN 'generate_club_competition' THEN keys:=ARRAY['p_club','p_season','p_agenda','p_competition','p_request','p_revision']; required_keys:=ARRAY['p_club','p_season','p_agenda','p_competition','p_request','p_revision'];
  WHEN 'manage_club_fixture_replacement' THEN keys:=ARRAY['p_club','p_competition','p_fixture','p_original','p_request','p_revision','p_action','p_player','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_fixture','p_original','p_request','p_revision','p_action'];
  WHEN 'manage_club_formation_draft' THEN keys:=ARRAY['p_club','p_season','p_agenda','p_request','p_revision','p_slot','p_action','p_points','p_reason']; required_keys:=ARRAY['p_club','p_season','p_agenda','p_request','p_revision','p_slot','p_action'];
  WHEN 'manage_club_manual_roster' THEN keys:=ARRAY['p_club','p_player','p_request','p_action','p_expected_revision','p_name','p_position','p_jersey','p_agenda','p_reason']; required_keys:=ARRAY['p_club','p_player','p_request','p_action','p_expected_revision'];
  WHEN 'manage_club_matchday' THEN keys:=ARRAY['p_club','p_competition','p_fixture','p_request','p_revision','p_action','p_event','p_kind','p_participant','p_assist','p_minute','p_note','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_fixture','p_request','p_revision','p_action'];
  WHEN 'manage_club_season_absence' THEN keys:=ARRAY['p_club','p_season','p_player','p_request','p_revision','p_action','p_replacement','p_reason']; required_keys:=ARRAY['p_club','p_season','p_player','p_request','p_revision','p_action'];
  WHEN 'manage_club_season_entry' THEN keys:=ARRAY['p_club','p_season','p_player','p_request','p_action','p_revision','p_reason']; required_keys:=ARRAY['p_club','p_season','p_player','p_request','p_action','p_revision'];
  WHEN 'record_club_external_match' THEN keys:=ARRAY['p_club','p_agenda','p_request','p_revision','p_for','p_against','p_players','p_motm','p_clean_sheet','p_goals','p_assists','p_reason']; required_keys:=ARRAY['p_club','p_agenda','p_request','p_revision','p_for','p_against','p_players'];
  WHEN 'save_club_agenda' THEN keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_kind','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee','p_opponent','p_external_players']; required_keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_kind','p_starts_at','p_venue','p_capacity','p_goalkeeper_capacity','p_waitlist_enabled','p_player_fee','p_goalkeeper_fee'];
  WHEN 'save_club_agenda_plan' THEN keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_teams','p_duration','p_count','p_format','p_legs','p_preparation']; required_keys:=ARRAY['p_club','p_agenda','p_expected_revision','p_request','p_teams','p_duration','p_count','p_format','p_legs'];
  WHEN 'save_club_season' THEN keys:=ARRAY['p_club','p_season','p_request','p_revision','p_name','p_start','p_end','p_capacity','p_open','p_reg_start','p_reg_end','p_gk','p_reason']; required_keys:=ARRAY['p_club','p_season','p_request','p_revision','p_name','p_start','p_end','p_capacity','p_open'];
  WHEN 'save_club_season_plan' THEN keys:=ARRAY['p_club','p_season','p_request','p_revision','p_teams','p_duration','p_count','p_format','p_legs','p_days','p_venue','p_preparation']; required_keys:=ARRAY['p_club','p_season','p_request','p_revision','p_teams','p_duration','p_count','p_format','p_legs','p_days','p_venue'];
  WHEN 'save_my_profile' THEN keys:=ARRAY['p_request','p_revision','p_name','p_city','p_position','p_jersey','p_username']; required_keys:=ARRAY['p_request','p_revision','p_name','p_city','p_position'];
  WHEN 'set_agenda_attendance' THEN keys:=ARRAY['p_club','p_agenda','p_player','p_status','p_expected_revision','p_request','p_reason']; required_keys:=ARRAY['p_club','p_agenda','p_player','p_status','p_expected_revision','p_request'];
  WHEN 'set_agenda_state' THEN keys:=ARRAY['p_club','p_agenda','p_action','p_expected_revision','p_request','p_reason']; required_keys:=ARRAY['p_club','p_agenda','p_action','p_expected_revision','p_request'];
  WHEN 'set_club_season_state' THEN keys:=ARRAY['p_club','p_season','p_request','p_revision','p_action','p_reason']; required_keys:=ARRAY['p_club','p_season','p_request','p_revision','p_action'];
  WHEN 'set_club_session_motm' THEN keys:=ARRAY['p_club','p_competition','p_date','p_participant','p_request','p_revision','p_reason']; required_keys:=ARRAY['p_club','p_competition','p_date','p_participant','p_request','p_revision'];
  ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
 END CASE;
 IF NOT(p_args ?& coalesce(required_keys,keys)) OR (p_args-keys)<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 c:=(p_args->>'p_club')::uuid;req:=(p_args->>'p_request')::uuid;
 IF (c IS NULL AND p_rpc<>'save_my_profile') OR req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_rpc<>'save_my_profile' AND NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND (m.role IN ('OWNER','MATCH_ADMIN') OR p_rpc='set_agenda_attendance' OR (p_rpc='manage_club_season_entry' AND p_args->>'p_action' IN ('JOIN','LEAVE'))) AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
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
 IF (EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=req) OR EXISTS(SELECT 1 FROM gasbola_private.identity_requests ir WHERE ir.actor_id=actor AND ir.request_id=req) OR EXISTS(SELECT 1 FROM gasbola_private.finance_requests fr WHERE fr.actor_id=actor AND fr.request_id=req)) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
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
   WHEN 'add_manual_player_to_club_season' THEN SELECT public.add_manual_player_to_club_season(a.p_club,a.p_season,a.p_player,a.p_request,a.p_revision,a.p_name,a.p_position,a.p_reason) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_name text,p_position text,p_reason text);
   WHEN 'edit_club_competition_teams' THEN SELECT public.edit_club_competition_teams(a.p_club,a.p_competition,a.p_request,a.p_revision,a.p_action,a.p_teams,a.p_reason) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_teams jsonb,p_reason text);
   WHEN 'edit_club_fixture_schedule' THEN SELECT public.edit_club_fixture_schedule(a.p_club,a.p_competition,a.p_request,a.p_revision,a.p_action,a.p_fixture,a.p_start,a.p_other,a.p_home,a.p_away,a.p_reason) INTO result FROM jsonb_to_record('{"p_start":null,"p_other":null,"p_home":null,"p_away":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_fixture uuid,p_start timestamp with time zone,p_other uuid,p_home uuid,p_away uuid,p_reason text);
   WHEN 'finalize_club_match' THEN SELECT public.finalize_club_match(a.p_club,a.p_competition,a.p_fixture,a.p_request,a.p_revision,a.p_action,a.p_played,a.p_motm,a.p_keepers,a.p_goals,a.p_assists,a.p_reason) INTO result FROM jsonb_to_record('{"p_played":null,"p_motm":null,"p_keepers":[],"p_goals":null,"p_assists":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_played uuid[],p_motm uuid,p_keepers uuid[],p_goals boolean,p_assists boolean,p_reason text);
   WHEN 'generate_club_competition' THEN SELECT public.generate_club_competition(a.p_club,a.p_season,a.p_agenda,a.p_competition,a.p_request,a.p_revision) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_agenda uuid,p_competition uuid,p_request uuid,p_revision bigint);
   WHEN 'manage_club_fixture_replacement' THEN SELECT public.manage_club_fixture_replacement(a.p_club,a.p_competition,a.p_fixture,a.p_original,a.p_request,a.p_revision,a.p_action,a.p_player,a.p_reason) INTO result FROM jsonb_to_record('{"p_player":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_fixture uuid,p_original uuid,p_request uuid,p_revision bigint,p_action text,p_player uuid,p_reason text);
   WHEN 'manage_club_formation_draft' THEN SELECT public.manage_club_formation_draft(a.p_club,a.p_season,a.p_agenda,a.p_request,a.p_revision,a.p_slot,a.p_action,a.p_points,a.p_reason) INTO result FROM jsonb_to_record('{"p_points":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_slot integer,p_action text,p_points jsonb,p_reason text);
   WHEN 'manage_club_manual_roster' THEN SELECT public.manage_club_manual_roster(a.p_club,a.p_player,a.p_request,a.p_action,a.p_expected_revision,a.p_name,a.p_position,a.p_jersey,a.p_agenda,a.p_reason) INTO result FROM jsonb_to_record('{"p_name":null,"p_position":null,"p_jersey":null,"p_agenda":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_player uuid,p_request uuid,p_action text,p_expected_revision bigint,p_name text,p_position text,p_jersey integer,p_agenda uuid,p_reason text);
   WHEN 'manage_club_matchday' THEN SELECT public.manage_club_matchday(a.p_club,a.p_competition,a.p_fixture,a.p_request,a.p_revision,a.p_action,a.p_event,a.p_kind,a.p_participant,a.p_assist,a.p_minute,a.p_note,a.p_reason) INTO result FROM jsonb_to_record('{"p_event":null,"p_kind":null,"p_participant":null,"p_assist":null,"p_minute":null,"p_note":"","p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_event uuid,p_kind text,p_participant uuid,p_assist uuid,p_minute integer,p_note text,p_reason text);
   WHEN 'manage_club_season_absence' THEN SELECT public.manage_club_season_absence(a.p_club,a.p_season,a.p_player,a.p_request,a.p_revision,a.p_action,a.p_replacement,a.p_reason) INTO result FROM jsonb_to_record('{"p_replacement":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_action text,p_replacement uuid,p_reason text);
   WHEN 'manage_club_season_entry' THEN SELECT public.manage_club_season_entry(a.p_club,a.p_season,a.p_player,a.p_request,a.p_action,a.p_revision,a.p_reason) INTO result FROM jsonb_to_record('{"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_action text,p_revision bigint,p_reason text);
   WHEN 'record_club_external_match' THEN SELECT public.record_club_external_match(a.p_club,a.p_agenda,a.p_request,a.p_revision,a.p_for,a.p_against,a.p_players,a.p_motm,a.p_clean_sheet,a.p_goals,a.p_assists,a.p_reason) INTO result FROM jsonb_to_record('{"p_motm":null,"p_clean_sheet":null,"p_goals":null,"p_assists":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_for integer,p_against integer,p_players jsonb,p_motm uuid,p_clean_sheet uuid,p_goals boolean,p_assists boolean,p_reason text);
   WHEN 'save_club_agenda' THEN SELECT public.save_club_agenda(a.p_club,a.p_agenda,a.p_expected_revision,a.p_request,a.p_kind,a.p_starts_at,a.p_venue,a.p_capacity,a.p_goalkeeper_capacity,a.p_waitlist_enabled,a.p_player_fee,a.p_goalkeeper_fee,a.p_opponent,a.p_external_players) INTO result FROM jsonb_to_record('{"p_opponent":null,"p_external_players":null}'::jsonb || p_args) AS a(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_kind text,p_starts_at timestamp with time zone,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_opponent text,p_external_players integer);
   WHEN 'save_club_agenda_plan' THEN SELECT public.save_club_agenda_plan(a.p_club,a.p_agenda,a.p_expected_revision,a.p_request,a.p_teams,a.p_duration,a.p_count,a.p_format,a.p_legs,a.p_preparation) INTO result FROM jsonb_to_record('{"p_preparation":null}'::jsonb || p_args) AS a(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb);
   WHEN 'save_club_season' THEN SELECT public.save_club_season(a.p_club,a.p_season,a.p_request,a.p_revision,a.p_name,a.p_start,a.p_end,a.p_capacity,a.p_open,a.p_reg_start,a.p_reg_end,a.p_gk,a.p_reason) INTO result FROM jsonb_to_record('{"p_reg_start":null,"p_reg_end":null,"p_gk":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_name text,p_start date,p_end date,p_capacity integer,p_open boolean,p_reg_start date,p_reg_end date,p_gk integer,p_reason text);
   WHEN 'save_club_season_plan' THEN SELECT public.save_club_season_plan(a.p_club,a.p_season,a.p_request,a.p_revision,a.p_teams,a.p_duration,a.p_count,a.p_format,a.p_legs,a.p_days,a.p_venue,a.p_preparation) INTO result FROM jsonb_to_record('{"p_preparation":null}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb);
   WHEN 'save_my_profile' THEN SELECT public.save_my_profile(a.p_request,a.p_revision,a.p_name,a.p_city,a.p_position,a.p_jersey,a.p_username) INTO result FROM jsonb_to_record('{"p_jersey":null,"p_username":null}'::jsonb || p_args) AS a(p_request uuid,p_revision bigint,p_name text,p_city text,p_position text,p_jersey integer,p_username text);
   WHEN 'set_agenda_attendance' THEN SELECT public.set_agenda_attendance(a.p_club,a.p_agenda,a.p_player,a.p_status,a.p_expected_revision,a.p_request,a.p_reason) INTO result FROM jsonb_to_record('{"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_agenda uuid,p_player uuid,p_status text,p_expected_revision bigint,p_request uuid,p_reason text);
   WHEN 'set_agenda_state' THEN SELECT public.set_agenda_state(a.p_club,a.p_agenda,a.p_action,a.p_expected_revision,a.p_request,a.p_reason) INTO result FROM jsonb_to_record('{"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_agenda uuid,p_action text,p_expected_revision bigint,p_request uuid,p_reason text);
   WHEN 'set_club_season_state' THEN SELECT public.set_club_season_state(a.p_club,a.p_season,a.p_request,a.p_revision,a.p_action,a.p_reason) INTO result FROM jsonb_to_record('{"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_action text,p_reason text);
   WHEN 'set_club_session_motm' THEN SELECT public.set_club_session_motm(a.p_club,a.p_competition,a.p_date,a.p_participant,a.p_request,a.p_revision,a.p_reason) INTO result FROM jsonb_to_record('{"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_competition uuid,p_date date,p_participant uuid,p_request uuid,p_revision bigint,p_reason text);
   ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
  END CASE;
  IF jsonb_typeof(result) IS DISTINCT FROM 'object' OR NOT (CASE WHEN p_rpc='save_my_profile' THEN EXISTS(SELECT 1 FROM gasbola_private.identity_requests ir WHERE ir.actor_id=actor AND ir.request_id=req AND jsonb_typeof(ir.result)='object') ELSE EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=req AND jsonb_typeof(ar.result)='object') END) THEN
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
  IF (EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=p_request) OR EXISTS(SELECT 1 FROM gasbola_private.identity_requests ir WHERE ir.actor_id=actor AND ir.request_id=p_request) OR EXISTS(SELECT 1 FROM gasbola_private.finance_requests fr WHERE fr.actor_id=actor AND fr.request_id=p_request)) THEN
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
-- Verify original ACL before taking ownership of the additional direct routes.
DO $body$ DECLARE f regprocedure; BEGIN FOREACH f IN ARRAY ARRAY['public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text)'::regprocedure,'gasbola_private.add_manual_player_to_season(uuid,uuid,uuid,uuid,bigint,text,text,text)'::regprocedure,'public.edit_club_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure,'gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure,'public.edit_club_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamp with time zone,uuid,uuid,uuid,text)'::regprocedure,'gasbola_private.edit_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamp with time zone,uuid,uuid,uuid,text)'::regprocedure,'public.finalize_club_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure,'gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)'::regprocedure,'public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint)'::regprocedure,'gasbola_private.generate_competition(uuid,uuid,uuid,uuid,uuid,bigint)'::regprocedure,'public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text)'::regprocedure,'gasbola_private.manage_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text)'::regprocedure,'public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text)'::regprocedure,'gasbola_private.manage_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text)'::regprocedure,'public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text)'::regprocedure,'gasbola_private.manage_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text)'::regprocedure,'public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure,'gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure,'public.manage_club_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text)'::regprocedure,'gasbola_private.manage_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text)'::regprocedure,'public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text)'::regprocedure,'gasbola_private.manage_season_entry(uuid,uuid,uuid,uuid,text,bigint,text)'::regprocedure,'public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text)'::regprocedure,'gasbola_private.record_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text)'::regprocedure,'public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamp with time zone,text,integer,integer,boolean,integer,integer,text,integer)'::regprocedure,'gasbola_private.save_agenda(uuid,uuid,bigint,uuid,text,timestamp with time zone,text,integer,integer,boolean,integer,integer,text,integer)'::regprocedure,'public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb)'::regprocedure,'gasbola_private.save_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb)'::regprocedure,'public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text)'::regprocedure,'gasbola_private.save_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text)'::regprocedure,'public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb)'::regprocedure,'gasbola_private.save_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb)'::regprocedure,'public.save_my_profile(uuid,bigint,text,text,text,integer,text)'::regprocedure,'gasbola_private.save_own_profile(uuid,bigint,text,text,text,integer,text)'::regprocedure,'public.set_agenda_attendance(uuid,uuid,uuid,text,bigint,uuid,text)'::regprocedure,'gasbola_private.set_attendance(uuid,uuid,uuid,text,bigint,uuid,text)'::regprocedure,'public.set_agenda_state(uuid,uuid,text,bigint,uuid,text)'::regprocedure,'gasbola_private.set_agenda_state(uuid,uuid,text,bigint,uuid,text)'::regprocedure,'public.set_club_season_state(uuid,uuid,uuid,bigint,text,text)'::regprocedure,'gasbola_private.set_season_state(uuid,uuid,uuid,bigint,text,text)'::regprocedure,'public.set_club_session_motm(uuid,uuid,date,uuid,uuid,bigint,text)'::regprocedure,'gasbola_private.set_session_motm(uuid,uuid,date,uuid,uuid,bigint,text)'::regprocedure] LOOP IF NOT has_function_privilege('authenticated',f,'EXECUTE') OR has_function_privilege('anon',f,'EXECUTE') OR has_function_privilege('service_role',f,'EXECUTE') THEN RAISE EXCEPTION 'Unexpected direct RPC ACL: %',f; END IF; END LOOP; END $body$;
REVOKE EXECUTE ON FUNCTION public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text),
 gasbola_private.add_manual_player_to_season(uuid,uuid,uuid,uuid,bigint,text,text,text),
 public.edit_club_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text),
 gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text),
 public.edit_club_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamp with time zone,uuid,uuid,uuid,text),
 gasbola_private.edit_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamp with time zone,uuid,uuid,uuid,text),
 public.finalize_club_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text),
 gasbola_private.finalize_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text),
 public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint),
 gasbola_private.generate_competition(uuid,uuid,uuid,uuid,uuid,bigint),
 public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text),
 gasbola_private.manage_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text),
 public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text),
 gasbola_private.manage_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text),
 public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text),
 gasbola_private.manage_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text),
 public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text),
 gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text),
 public.manage_club_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text),
 gasbola_private.manage_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text),
 public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text),
 gasbola_private.manage_season_entry(uuid,uuid,uuid,uuid,text,bigint,text),
 public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text),
 gasbola_private.record_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text),
 public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamp with time zone,text,integer,integer,boolean,integer,integer,text,integer),
 gasbola_private.save_agenda(uuid,uuid,bigint,uuid,text,timestamp with time zone,text,integer,integer,boolean,integer,integer,text,integer),
 public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb),
 gasbola_private.save_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb),
 public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text),
 gasbola_private.save_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text),
 public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb),
 gasbola_private.save_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb),
 public.save_my_profile(uuid,bigint,text,text,text,integer,text),
 gasbola_private.save_own_profile(uuid,bigint,text,text,text,integer,text),
 public.set_agenda_attendance(uuid,uuid,uuid,text,bigint,uuid,text),
 gasbola_private.set_attendance(uuid,uuid,uuid,text,bigint,uuid,text),
 public.set_agenda_state(uuid,uuid,text,bigint,uuid,text),
 gasbola_private.set_agenda_state(uuid,uuid,text,bigint,uuid,text),
 public.set_club_season_state(uuid,uuid,uuid,bigint,text,text),
 gasbola_private.set_season_state(uuid,uuid,uuid,bigint,text,text),
 public.set_club_session_motm(uuid,uuid,date,uuid,uuid,bigint,text),
 gasbola_private.set_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
