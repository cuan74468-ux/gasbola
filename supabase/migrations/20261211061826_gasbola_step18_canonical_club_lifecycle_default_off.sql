BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='35s';
DO $install$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') OR to_regclass('gasbola_private.club_gallery_assets') IS NOT NULL OR EXISTS(SELECT 1 FROM pg_trigger WHERE NOT tgisinternal AND tgname LIKE 'aa_lifecycle_%') OR EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND policyname LIKE 'gasbola_lifecycle_%') THEN RAISE EXCEPTION 'INSTALL_BASELINE_CHANGED'; END IF; END $install$;
SELECT set_config('gasbola.install_data_fingerprint',(SELECT md5(coalesce(string_agg(v,'|' ORDER BY v),'')) FROM (SELECT 'club:'||to_jsonb(c)::text v FROM public.clubs c UNION ALL SELECT 'storage:'||to_jsonb(o)::text FROM storage.objects o UNION ALL SELECT 'bucket:'||to_jsonb(b)::text FROM storage.buckets b) s),true);
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM '785865be804989f07bd99fe3610c2ec8' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_execute'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '59ebe7bac58b0c405feafc99cd5043e6' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_reserve'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_execute(p_rpc text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.matchday_recovery_validate(p_rpc,p_args); req uuid:=(p_args->>'p_request')::uuid; j gasbola_private.matchday_recovery_journal%ROWTYPE; result jsonb;
BEGIN
 -- Serialize recovery with lifecycle transitions; shared holders do not block one another.
 PERFORM pg_advisory_xact_lock_shared(20261210,1801);
 actor:=gasbola_private.matchday_recovery_validate(p_rpc,p_args);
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
   WHEN 'request_my_club' THEN SELECT public.request_my_club(a.p_club,a.p_request,a.p_name,a.p_sport,a.p_city,a.p_venue,a.p_format,a.p_caption,a.p_primary,a.p_secondary) INTO result FROM jsonb_to_record('{"p_caption":"","p_primary":"#202020","p_secondary":"#ffffff"}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_name text,p_sport text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text);
   WHEN 'review_club_request' THEN SELECT public.review_club_request(a.p_club,a.p_request,a.p_revision,a.p_approve,a.p_reason) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_approve boolean,p_reason text);
   WHEN 'manage_club_identity' THEN SELECT public.manage_club_identity(a.p_club,a.p_request,a.p_revision,a.p_action,a.p_name,a.p_city,a.p_venue,a.p_format,a.p_caption,a.p_primary,a.p_secondary,a.p_showcase,a.p_capacity,a.p_reason) INTO result FROM jsonb_to_record('{"p_name":null,"p_city":null,"p_venue":null,"p_format":null,"p_caption":null,"p_primary":null,"p_secondary":null,"p_showcase":null,"p_capacity":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_name text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text,p_showcase boolean,p_capacity integer,p_reason text);
   WHEN 'manage_club_membership' THEN SELECT public.manage_club_membership(a.p_club,a.p_request,a.p_action,a.p_expected_revision,a.p_member,a.p_position,a.p_jersey,a.p_mode,a.p_reason) INTO result FROM jsonb_to_record('{"p_member":null,"p_position":null,"p_jersey":null,"p_mode":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_action text,p_expected_revision bigint,p_member uuid,p_position text,p_jersey integer,p_mode text,p_reason text);
   WHEN 'join_club_by_invite' THEN SELECT public.join_club_by_invite(a.p_code,a.p_request,a.p_revision,a.p_position,a.p_jersey,a.p_club) INTO result FROM jsonb_to_record('{"p_jersey":null,"p_club":null}'::jsonb || p_args) AS a(p_code text,p_request uuid,p_revision bigint,p_position text,p_jersey integer,p_club uuid);
   WHEN 'manage_club_role_request' THEN SELECT public.manage_club_role_request(a.p_club,a.p_id,a.p_request,a.p_revision,a.p_action,a.p_member,a.p_role,a.p_approve,a.p_reason) INTO result FROM jsonb_to_record('{"p_member":null,"p_role":null,"p_approve":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_id uuid,p_request uuid,p_revision bigint,p_action text,p_member uuid,p_role text,p_approve boolean,p_reason text);
   WHEN 'set_club_career_defaults' THEN SELECT public.set_club_career_defaults(a.p_club,a.p_request,a.p_revision,a.p_goals,a.p_assists) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_goals boolean,p_assists boolean);
   WHEN 'save_canonical_social' THEN SELECT gasbola_private.save_canonical_social(a.p_request,a.p_revision,a.p_club,a.p_links) INTO result FROM jsonb_to_record(p_args) AS a(p_request uuid,p_revision bigint,p_club uuid,p_links jsonb);
   WHEN 'save_canonical_player_bio' THEN SELECT gasbola_private.save_canonical_player_bio(a.p_request,a.p_revision,a.p_bio) INTO result FROM jsonb_to_record(p_args) AS a(p_request uuid,p_revision bigint,p_bio jsonb);
   WHEN 'save_canonical_club_defaults' THEN SELECT gasbola_private.save_canonical_club_defaults(a.p_club,a.p_request,a.p_revision,a.p_settings) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_settings jsonb);
   WHEN 'manage_club_agenda_guest' THEN SELECT public.manage_club_agenda_guest(a.p_club,a.p_agenda,a.p_request,a.p_action,a.p_expected_revision,a.p_guest,a.p_position,a.p_open,a.p_cap,a.p_caption,a.p_cost) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_expected_revision bigint,p_guest uuid,p_position text,p_open boolean,p_cap integer,p_caption text,p_cost text);
   WHEN 'manage_club_finance' THEN SELECT public.manage_club_finance(a.p_club,a.p_request,a.p_action,a.p_payload) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_request uuid,p_action text,p_payload jsonb);
   ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
  END CASE;
  IF jsonb_typeof(result) IS DISTINCT FROM 'object' OR NOT (CASE WHEN p_rpc IN ('save_my_profile','request_my_club','save_canonical_player_bio','save_canonical_social') THEN EXISTS(SELECT 1 FROM gasbola_private.identity_requests ir WHERE ir.actor_id=actor AND ir.request_id=req AND jsonb_typeof(ir.result)='object') WHEN p_rpc='manage_club_finance' THEN EXISTS(SELECT 1 FROM gasbola_private.finance_requests fr WHERE fr.actor_id=actor AND fr.request_id=req AND fr.club_id=(p_args->>'p_club')::uuid AND jsonb_typeof(fr.result)='object') ELSE EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=req AND jsonb_typeof(ar.result)='object') END) THEN
   RAISE EXCEPTION 'RECOVERY_RECEIPT_MISSING' USING ERRCODE='XX000';
  END IF;
  UPDATE gasbola_private.matchday_recovery_journal SET status='COMMITTED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 EXCEPTION WHEN invalid_parameter_value OR insufficient_privilege OR object_not_in_prerequisite_state OR serialization_failure OR integrity_constraint_violation THEN
  UPDATE gasbola_private.matchday_recovery_journal SET status='FAILED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 END;
 RETURN gasbola_private.matchday_recovery_view(j);
END $function$;

CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_reserve(p_rpc text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.matchday_recovery_validate(p_rpc,p_args); req uuid:=(p_args->>'p_request')::uuid; c uuid:=(p_args->>'p_club')::uuid; digest bytea:=sha256(convert_to(p_args::text,'UTF8')); j gasbola_private.matchday_recovery_journal%ROWTYPE;
BEGIN
 -- Serialize recovery with lifecycle transitions; shared holders do not block one another.
 PERFORM pg_advisory_xact_lock_shared(20261210,1801);
 actor:=gasbola_private.matchday_recovery_validate(p_rpc,p_args);
 -- New club may not exist yet; invitations need not reveal a club ID.
 IF p_rpc IN ('request_my_club','join_club_by_invite') THEN c:=NULL;
 ELSIF p_rpc IN ('review_club_request','manage_club_identity','manage_club_membership','manage_club_role_request','set_club_career_defaults') THEN
  -- Attribute only an existing regular club known to this actor; never disclose the stored scope in the receipt.
  IF NOT EXISTS(SELECT 1 FROM public.clubs cl WHERE cl.id=c AND cl.workspace_kind='REGULAR' AND
   (EXISTS(SELECT 1 FROM public.club_memberships m WHERE m.club_id=cl.id AND m.user_id=actor AND m.status IN ('PENDING','APPROVED'))
    OR EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=actor AND a.active))) THEN c:=NULL; END IF;
 END IF;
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
END $function$;
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM 'b203affcf172652cb5f86780fde93c0b' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_execute'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '945e8006acae245811837ff78b320588' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_reserve'; END IF;
END $guard$;

SET LOCAL lock_timeout='5s';
-- Candidate only: scoped member history. No production status constraint, grant or mutation.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.workspace_read_actor()'::regprocedure) IS DISTINCT FROM 'd1a7696bfdfa3dce17c74f7f340474b8' OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.is_approved_member(uuid)'::regprocedure) IS DISTINCT FROM 'c946892aa1885ebec6042ae7d36ac4fa' THEN RAISE EXCEPTION 'CLUB_HISTORY_BASELINE_CHANGED'; END IF;
 IF to_regprocedure('gasbola_private.suspended_club_history(uuid,text,integer,integer)') IS NOT NULL OR to_regprocedure('public.get_suspended_club_history(uuid,text,integer,integer)') IS NOT NULL THEN RAISE EXCEPTION 'CLUB_HISTORY_EXISTS'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.suspended_club_history(p_club uuid,p_section text,p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); c public.clubs%ROWTYPE; m public.club_memberships%ROWTYPE; rows jsonb:='[]'; total bigint:=0; finance_all boolean;
BEGIN
 IF p_club IS NULL OR p_section IS NULL OR p_section NOT IN ('overview','fixtures','external','dues','cash') OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT * INTO c FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' AND status='SUSPENDED';
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO m FROM public.club_memberships WHERE club_id=c.id AND user_id=actor AND status='APPROVED';
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 finance_all:=m.role IN ('OWNER','TREASURER');
 IF p_section='fixtures' THEN
  SELECT count(*) INTO total FROM public.match_fixtures f WHERE f.club_id=c.id AND f.status='FINISHED';
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.starts_at DESC,q.id),'[]') INTO rows FROM (
   SELECT f.id,f.competition_id,f.home_team_id,f.away_team_id,
    coalesce(nullif(btrim(h.label),''),'Tim tuan rumah') AS home_label,
    coalesce(nullif(btrim(a.label),''),'Tim tamu') AS away_label,
    f.starts_at,f.home_score,f.away_score,f.finalized_at
   FROM public.match_fixtures f
   LEFT JOIN public.competition_teams h ON h.id=f.home_team_id AND h.club_id=f.club_id AND h.competition_id=f.competition_id
   LEFT JOIN public.competition_teams a ON a.id=f.away_team_id AND a.club_id=f.club_id AND a.competition_id=f.competition_id
   WHERE f.club_id=c.id AND f.status='FINISHED' ORDER BY f.starts_at DESC,f.id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='external' THEN
  SELECT count(*) INTO total FROM public.external_match_results e WHERE e.club_id=c.id;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.agenda_id),'[]') INTO rows FROM (
   SELECT e.agenda_id,e.score_for,e.score_against,e.recorded_at,e.corrected_at,
    coalesce(nullif(btrim(a.opponent_name),''),'Lawan belum tercatat') AS opponent_name,
    a.starts_at
   FROM public.external_match_results e LEFT JOIN public.club_agendas a ON a.id=e.agenda_id AND a.club_id=e.club_id WHERE e.club_id=c.id ORDER BY e.recorded_at DESC,e.agenda_id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='dues' THEN
  SELECT count(*) INTO total FROM public.club_dues d WHERE d.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_players p WHERE p.club_id=d.club_id AND p.id=d.player_id AND p.membership_id=m.id));
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),'[]') INTO rows FROM (
   SELECT d.id,d.cycle_id,d.player_id,d.amount_idr,d.created_at FROM public.club_dues d WHERE d.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_players p WHERE p.club_id=d.club_id AND p.id=d.player_id AND p.membership_id=m.id)) ORDER BY d.created_at DESC,d.id LIMIT p_limit OFFSET p_offset
  ) q;
 ELSIF p_section='cash' THEN
  SELECT count(*) INTO total FROM public.club_cash_entries x WHERE x.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_dues d JOIN public.club_players p ON p.club_id=d.club_id AND p.id=d.player_id WHERE d.club_id=x.club_id AND d.id=x.due_id AND p.membership_id=m.id));
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.recorded_at DESC,q.id),'[]') INTO rows FROM (
   SELECT x.id,x.cycle_id,x.due_id,x.direction,x.entry_kind,x.amount_idr,x.title,x.reversal_of,x.recorded_at FROM public.club_cash_entries x WHERE x.club_id=c.id AND (finance_all OR EXISTS(SELECT 1 FROM public.club_dues d JOIN public.club_players p ON p.club_id=d.club_id AND p.id=d.player_id WHERE d.club_id=x.club_id AND d.id=x.due_id AND p.membership_id=m.id)) ORDER BY x.recorded_at DESC,x.id LIMIT p_limit OFFSET p_offset
  ) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_SUSPENDED_CLUB_HISTORY_V1','userId',actor,'clubId',c.id,'name',c.name,'status',c.status,'revision',c.revision,'role',m.role,'readOnly',true,'financeScope',CASE WHEN finance_all THEN 'CLUB' ELSE 'SELF' END,'section',p_section,'rows',rows,'total',total,'limit',p_limit,'offset',p_offset);
END $body$;
CREATE FUNCTION public.get_suspended_club_history(p_club uuid,p_section text,p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.suspended_club_history(p_club,p_section,p_limit,p_offset);
$body$;
REVOKE ALL ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) FROM PUBLIC,anon,authenticated,service_role;

SET LOCAL lock_timeout='5s';
-- WIP transition core: keep fenced. No status constraint expansion or activation.
-- Do not ship until all writer paths are serialized and lifecycle CI is complete.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.integration_admin_actor()'::regprocedure) IS DISTINCT FROM 'dbfde631806cda2afb88be03c4feabfe'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure) IS DISTINCT FROM '464f714b678a6afe65ec8ae25b2c4eb2'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure) IS DISTINCT FROM 'c923f60c452e16c9fc98365ae2f0ac6b'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '945e8006acae245811837ff78b320588'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM 'b203affcf172652cb5f86780fde93c0b'
 THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BASELINE_CHANGED'; END IF;
 IF to_regprocedure('gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text)') IS NOT NULL OR to_regprocedure('public.transition_platform_club(uuid,uuid,bigint,text,text)') IS NOT NULL THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_EXISTS'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.transition_platform_club(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); c public.clubs%ROWTYPE; prior gasbola_private.attendance_requests%ROWTYPE; intent jsonb; previous jsonb; receipt jsonb; preflight jsonb; target text; why text:=btrim(p_reason); invites_revoked integer;
BEGIN
 IF p_club IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR p_action IS NULL OR p_action NOT IN ('SUSPEND','REACTIVATE') OR why IS NULL OR char_length(why) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':platform-club-lifecycle:'||p_request::text,0));
 intent:=jsonb_build_object('action','PLATFORM_CLUB_'||p_action,'club',p_club,'revision',p_revision,'reason',why);
 SELECT * INTO prior FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.club_id<>p_club OR prior.payload IS DISTINCT FROM intent OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN prior.result;
 END IF;
 -- Acquire the same recovery gate exclusively before the club row, never wait on active operations.
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED' USING ERRCODE='55000'; END IF;
 IF NOT pg_try_advisory_xact_lock(20261210,1801) THEN RAISE EXCEPTION 'RECOVERY_BUSY' USING ERRCODE='55P03'; END IF;
 SELECT * INTO c FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF c.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
 IF (p_action='SUSPEND' AND c.status<>'APPROVED') OR (p_action='REACTIVATE' AND c.status<>'SUSPENDED') THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='55000'; END IF;
 -- Do not cancel or discard existing obligations. Recheck inside this transaction.
 -- Club-row lock alone is NOT a completed writer fence; activation remains prohibited.
 preflight:=gasbola_private.platform_club_suspension_preflight(c.id);
 IF preflight->'obligations'->>'approvedOwners' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'OWNER_REVIEW_REQUIRED' USING ERRCODE='55000'; END IF;
 IF p_action='SUSPEND' AND ((preflight->>'hasDetectedObligations') IS DISTINCT FROM 'false'
 OR EXISTS(SELECT 1 FROM gasbola_private.player_link_claims k WHERE k.club_id=c.id AND (k.status='CLAIMED' OR (k.status='ISSUED' AND k.expires_at>statement_timestamp())))) THEN RAISE EXCEPTION 'OBLIGATIONS_REVIEW_REQUIRED' USING ERRCODE='55000'; END IF;
 target:=CASE WHEN p_action='SUSPEND' THEN 'SUSPENDED' ELSE 'APPROVED' END;
 previous:=jsonb_build_object('status',c.status,'revision',c.revision,'publicShowcase',c.public_showcase,'admissionMode',c.admission_mode);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) VALUES(actor,p_request,p_club,intent) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 -- Revoke old invitation credential, never restore it or public consent automatically.
 DELETE FROM gasbola_private.club_invite_codes WHERE club_id=p_club;
 GET DIAGNOSTICS invites_revoked=ROW_COUNT;
 UPDATE public.clubs SET status=target,revision=revision+1,public_showcase=false,admission_mode='CLOSED' WHERE id=p_club RETURNING * INTO c;
 receipt:=jsonb_build_object('contract','GASBOLA_PLATFORM_CLUB_LIFECYCLE_V1','userId',actor,'clubId',c.id,'requestId',p_request,'action',p_action,'revision',c.revision,'status',c.status,'previous',previous,'publicShowcase',c.public_showcase,'admissionMode',c.admission_mode,'invitesRevoked',invites_revoked);
 UPDATE gasbola_private.attendance_requests SET result=receipt WHERE actor_id=actor AND request_id=p_request;
 RETURN receipt;
END $body$;
CREATE FUNCTION public.transition_platform_club(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.transition_platform_club(p_club,p_request,p_revision,p_action,p_reason);
$body$;
REVOKE ALL ON FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text),gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text) FROM PUBLIC,anon,authenticated,service_role;

SET LOCAL lock_timeout='5s';
-- Candidate only. Defense in depth, not an authorization grant or activation.
CREATE FUNCTION gasbola_private.lifecycle_club_row_fence()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE before_id uuid; after_id uuid; cid uuid; current_status text;
BEGIN
 IF TG_OP<>'INSERT' THEN before_id:=OLD.club_id; END IF;
 IF TG_OP<>'DELETE' THEN after_id:=NEW.club_id; END IF;
 IF before_id IS NULL AND after_id IS NULL THEN
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
 END IF;
 -- No wait while holding child-row locks. The transition uses the same exclusive gate.
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 -- Check both old/new scope, sorted to avoid cross-club lock-order inversion.
 FOR cid IN SELECT DISTINCT u.id FROM unnest(ARRAY[before_id,after_id]) AS u(id) WHERE u.id IS NOT NULL ORDER BY u.id LOOP
  SELECT c.status INTO current_status FROM public.clubs c WHERE c.id=cid FOR KEY SHARE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'CLUB_SCOPE_MISSING' USING ERRCODE='23503'; END IF;
  IF current_status='SUSPENDED' THEN RAISE EXCEPTION 'CLUB_SUSPENDED_READ_ONLY' USING ERRCODE='42501'; END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_club_row_fence() FROM PUBLIC,anon,authenticated,service_role;
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.ai_gateway_jobs',
 'gasbola_private.ai_media_jobs',
 'gasbola_private.matchday_recovery_journal',
 'gasbola_private.club_invite_codes',
 'gasbola_private.role_requests',
 'gasbola_private.player_link_claims',
 'gasbola_private.paid_mabar_drafts',
 'gasbola_private.paid_mabar_offers',
 'gasbola_private.paid_mabar_orders',
 'gasbola_private.paid_mabar_payment_events',
 'gasbola_private.payment_proof_intents',
 'gasbola_private.payment_proof_reviews',
 'gasbola_private.canonical_club_defaults',
 'gasbola_private.canonical_club_social',
 'gasbola_private.finance_requests',
 'gasbola_private.attendance_history',
 'gasbola_private.guest_status_history',
 'public.agenda_attendance',
 'public.agenda_guests',
 'public.club_agendas',
 'public.club_cash_entries',
 'public.club_competitions',
 'public.club_dues',
 'public.club_dues_cycles',
 'public.club_memberships',
 'public.club_players',
 'public.club_seasons',
 'public.competition_participants',
 'public.competition_session_motm',
 'public.competition_teams',
 'public.external_match_players',
 'public.external_match_results',
 'public.fixture_participants',
 'public.fixture_replacements',
 'public.formation_drafts',
 'public.match_events',
 'public.match_fixtures',
 'public.season_entries'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
CREATE FUNCTION gasbola_private.lifecycle_club_root_fence()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status='SUSPENDED' THEN RAISE EXCEPTION 'INVALID_LIFECYCLE_INSERT' USING ERRCODE='42501'; END IF;
  RETURN NEW;
 ELSIF TG_OP='DELETE' THEN
  IF OLD.status='SUSPENDED' THEN RAISE EXCEPTION 'CLUB_SUSPENDED_READ_ONLY' USING ERRCODE='42501'; END IF;
  RETURN OLD;
 END IF;
 IF OLD.status='SUSPENDED' OR NEW.status='SUSPENDED' THEN
  IF NOT EXISTS(SELECT 1 FROM pg_locks l WHERE l.locktype='advisory' AND l.pid=pg_backend_pid() AND l.classid=20261210::oid AND l.objid=1801::oid AND l.objsubid=2 AND l.mode='ExclusiveLock' AND l.granted)
   OR NOT ((OLD.status='APPROVED' AND NEW.status='SUSPENDED') OR (OLD.status='SUSPENDED' AND NEW.status='APPROVED'))
   OR NEW.workspace_kind IS DISTINCT FROM 'REGULAR' OR NEW.revision IS DISTINCT FROM OLD.revision+1
   OR NEW.public_showcase IS DISTINCT FROM false OR NEW.admission_mode IS DISTINCT FROM 'CLOSED'
   OR (to_jsonb(NEW)-ARRAY['status','revision','public_showcase','admission_mode']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','revision','public_showcase','admission_mode'])
  THEN RAISE EXCEPTION 'CLUB_SUSPENDED_READ_ONLY' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_club_root_fence() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aa_lifecycle_root_fence BEFORE INSERT OR UPDATE OR DELETE ON public.clubs FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_root_fence();

SET LOCAL lock_timeout='5s';
-- Candidate only: bounded canonical gallery, no public bucket, all RPCs fenced.
CREATE TABLE gasbola_private.club_gallery_assets(
 club_id uuid NOT NULL REFERENCES public.clubs(id),
 id uuid NOT NULL,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 caption text NOT NULL CHECK(char_length(caption)<=160),
 jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 20 AND 100000 AND substring(jpeg from 1 for 2)=decode('ffd8','hex') AND substring(jpeg from octet_length(jpeg)-1 for 2)=decode('ffd9','hex')),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,id)
);
ALTER TABLE gasbola_private.club_gallery_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.club_gallery_assets FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON gasbola_private.club_gallery_assets FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence();
CREATE FUNCTION gasbola_private.gallery_withdraw() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF OLD.public_showcase AND (NOT NEW.public_showcase OR NEW.status<>'APPROVED') THEN
  UPDATE gasbola_private.club_gallery_assets SET published=false,revision=revision+1 WHERE club_id=OLD.id AND published;
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER zz_gallery_withdraw BEFORE UPDATE ON public.clubs FOR EACH ROW EXECUTE FUNCTION gasbola_private.gallery_withdraw();
CREATE FUNCTION gasbola_private.club_gallery_core(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.workspace_read_actor(); c public.clubs%ROWTYPE; m public.club_memberships%ROWTYPE; r gasbola_private.club_gallery_assets%ROWTYPE; b bytea; rows jsonb;
BEGIN
 IF p_club IS NULL OR p_op IS NULL OR p_op NOT IN ('LIST','ADD','PUBLISH','WITHDRAW','DELETE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op<>'LIST' THEN
  IF current_setting('transaction_isolation')<>'read committed' OR NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
  SELECT * INTO c FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR' FOR UPDATE NOWAIT;
 ELSE
  SELECT * INTO c FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op<>'LIST' THEN
  SELECT * INTO m FROM public.club_memberships WHERE club_id=p_club AND user_id=a AND status='APPROVED' FOR SHARE NOWAIT;
 ELSE
  SELECT * INTO m FROM public.club_memberships WHERE club_id=p_club AND user_id=a AND status='APPROVED';
 END IF;
 IF NOT FOUND OR (p_op<>'LIST' AND m.role<>'OWNER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op='LIST' THEN
  IF p_id IS NOT NULL OR p_revision IS NOT NULL OR p_caption IS NOT NULL OR p_jpeg IS NOT NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 ELSE
  IF p_id IS NULL OR p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT * INTO r FROM gasbola_private.club_gallery_assets WHERE club_id=p_club AND id=p_id FOR UPDATE;
  IF p_op='ADD' THEN
   IF p_revision<>0 OR p_caption IS NULL OR char_length(p_caption)>160 OR p_jpeg IS NULL OR char_length(p_jpeg) NOT BETWEEN 28 AND 133336 OR p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   b:=decode(p_jpeg,'base64');
   IF replace(encode(b,'base64'),chr(10),'')<>p_jpeg OR octet_length(b) NOT BETWEEN 20 AND 100000 OR substring(b from 1 for 2)<>decode('ffd8','hex') OR substring(b from octet_length(b)-1 for 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023'; END IF;
   IF r.id IS NOT NULL THEN
    IF r.caption IS DISTINCT FROM p_caption OR r.jpeg IS DISTINCT FROM b THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
   ELSE
    IF (SELECT count(*) FROM gasbola_private.club_gallery_assets WHERE club_id=p_club)>=12 THEN RAISE EXCEPTION 'GALLERY_QUOTA' USING ERRCODE='55000'; END IF;
    INSERT INTO gasbola_private.club_gallery_assets(club_id,id,caption,jpeg) VALUES(p_club,p_id,p_caption,b);
   END IF;
  ELSE
   IF p_caption IS NOT NULL OR p_jpeg IS NOT NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   IF r.id IS NULL OR r.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
   IF p_op='PUBLISH' AND NOT c.public_showcase THEN RAISE EXCEPTION 'SHOWCASE_REQUIRED' USING ERRCODE='55000'; END IF;
   IF p_op='DELETE' THEN
    IF r.published THEN RAISE EXCEPTION 'WITHDRAW_FIRST' USING ERRCODE='55000'; END IF;
    DELETE FROM gasbola_private.club_gallery_assets WHERE club_id=p_club AND id=p_id;
   ELSE
    UPDATE gasbola_private.club_gallery_assets SET published=(p_op='PUBLISH'),revision=revision+1 WHERE club_id=p_club AND id=p_id;
   END IF;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'revision',g.revision,'caption',g.caption,'jpeg',replace(encode(g.jpeg,'base64'),chr(10),''),'published',g.published) ORDER BY g.created_at DESC,g.id),'[]') INTO rows FROM gasbola_private.club_gallery_assets g WHERE g.club_id=p_club AND (m.role='OWNER' OR (g.published AND c.public_showcase));
 RETURN jsonb_build_object('contract','GASBOLA_CLUB_GALLERY_V1','clubId',p_club,'owner',m.role='OWNER','showcase',c.public_showcase,'rows',rows);
END $body$;
-- Only a server-validated upload may call ADD. No authenticated grant on the core.
REVOKE ALL ON FUNCTION gasbola_private.club_gallery_core(uuid,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.club_gallery(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF p_op='ADD' THEN RAISE EXCEPTION 'VALIDATED_UPLOAD_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN gasbola_private.club_gallery_core(p_club,p_op,p_id,p_revision,p_caption,p_jpeg);
END $body$;
-- The Edge Function verifies the bearer with Supabase Auth and passes its session
-- (never caller-supplied actor/session fields). Recheck live session, demo, club and owner in DB.
-- Session claims are transaction-local and restored; no user can invoke this worker.
CREATE FUNCTION public.store_validated_club_gallery(p_actor uuid,p_session uuid,p_club uuid,p_id uuid,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE old_claims text:=current_setting('request.jwt.claims',true); old_sub text:=current_setting('request.jwt.claim.sub',true); result jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_session IS NULL OR NOT EXISTS(
  SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>statement_timestamp())
 ) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'session_id',p_session,'is_anonymous',false)::text,true);
 PERFORM set_config('request.jwt.claim.sub',p_actor::text,true);
 result:=gasbola_private.club_gallery_core(p_club,'ADD',p_id,0,p_caption,p_jpeg);
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 RETURN result;
END $body$;
REVOKE ALL ON FUNCTION public.store_validated_club_gallery(uuid,uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.club_gallery(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.club_gallery(p_club,p_op,p_id,p_revision,p_caption,p_jpeg) $body$;
CREATE FUNCTION gasbola_private.public_club_gallery(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'caption',g.caption,'jpeg',replace(encode(g.jpeg,'base64'),chr(10),'')) ORDER BY g.created_at DESC,g.id),'[]') FROM gasbola_private.club_gallery_assets g JOIN public.clubs c ON c.id=g.club_id WHERE g.club_id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND c.public_showcase AND g.published
$body$;
CREATE FUNCTION public.public_club_gallery(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.public_club_gallery(p_club) $body$;
REVOKE ALL ON FUNCTION gasbola_private.gallery_withdraw(),gasbola_private.club_gallery(uuid,text,uuid,integer,text,text),public.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.public_club_gallery(uuid),public.public_club_gallery(uuid) FROM PUBLIC,anon,authenticated,service_role;
-- Explicit allowlist for anonymous visitors; no base table privileges or private schema grant.
CREATE FUNCTION public.get_public_club_profile(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT coalesce((SELECT jsonb_build_object('contract','GASBOLA_PUBLIC_CLUB_V1','club',jsonb_build_object('id',c.id,'name',c.name,'sport',c.sport,'city',c.city,'caption',c.caption),'photos',gasbola_private.public_club_gallery(c.id)) FROM public.clubs c WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND c.public_showcase),jsonb_build_object('contract','GASBOLA_PUBLIC_CLUB_V1','club',NULL,'photos','[]'::jsonb))
$body$;
REVOKE ALL ON FUNCTION public.get_public_club_profile(uuid) FROM PUBLIC,anon,authenticated,service_role;

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM 'e9b89d4d5fd23a61cf04ce8024b42de3' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.platform_control_read(p_section text, p_offset integer, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); counts jsonb; rows jsonb:='[]'::jsonb; total bigint:=0;
BEGIN
 IF p_section IS NULL OR p_section NOT IN ('overview','clubs','accounts','audit','content') OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('accounts',(SELECT count(*) FROM auth.users WHERE NOT coalesce(is_anonymous,false)),'profiles',(SELECT count(*) FROM public.profiles),'activeClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='APPROVED'),'pendingClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='PENDING'),'suspendedClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='SUSPENDED'),'activeAdmins',(SELECT count(*) FROM gasbola_private.platform_admins WHERE active),'drafts',(SELECT count(*) FROM gasbola_private.platform_content_drafts WHERE status='DRAFT')) INTO counts;
 IF p_section='clubs' THEN
 SELECT count(*) INTO total FROM public.clubs WHERE workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM (SELECT c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='APPROVED') AS members FROM public.clubs c WHERE c.workspace_kind='REGULAR' ORDER BY c.name,c.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='accounts' THEN
 SELECT count(*) INTO total FROM auth.users WHERE NOT coalesce(is_anonymous,false);
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (SELECT u.id,p.display_name AS name,p.user_id IS NOT NULL AS has_profile,EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=u.id AND a.active) AS platform_admin,(SELECT count(*) FROM public.club_memberships m WHERE m.user_id=u.id AND m.status='APPROVED') AS memberships,CASE WHEN e.event_no IS NULL THEN 'NONE' WHEN e.action='REVOKE' THEN 'REVOKED' WHEN e.valid_until>now() THEN 'ACTIVE' ELSE 'EXPIRED' END AS service_record,e.valid_until AS service_valid_until FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id LEFT JOIN LATERAL (SELECT event_no,action,valid_until FROM gasbola_private.service_access_events WHERE target_id=u.id ORDER BY event_no DESC LIMIT 1) e ON true WHERE NOT coalesce(u.is_anonymous,false) ORDER BY u.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='audit' THEN
 SELECT (SELECT count(*) FROM gasbola_private.matchday_recovery_journal)+(SELECT count(*) FROM gasbola_private.platform_content_audit)+(SELECT count(*) FROM gasbola_private.service_access_events)+(SELECT count(*) FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_EDIT','PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL) INTO total;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.source,q.request_id,q.actor_id),'[]') INTO rows FROM (
 SELECT request_id,operation,status,updated_at,source,actor_id FROM (
 SELECT request_id,rpc_name AS operation,status,updated_at,'TRANSACTION'::text AS source,actor_id FROM gasbola_private.matchday_recovery_journal
 UNION ALL SELECT request_id,'CONTENT_'||action,'COMMITTED',created_at,'CMS',actor_id FROM gasbola_private.platform_content_audit
 UNION ALL SELECT request_id,'SERVICE_'||action,'COMMITTED',created_at,'SERVICE',actor_id FROM gasbola_private.service_access_events
 UNION ALL SELECT request_id,payload->>'action','COMMITTED',created_at,'ADMIN_CLUB',actor_id FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_EDIT','PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL
 ) events ORDER BY updated_at DESC,source,request_id,actor_id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='content' THEN
 SELECT count(*) INTO total FROM gasbola_private.platform_content_drafts;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]') INTO rows FROM (SELECT d.id,d.kind,d.title,d.body,d.status,d.revision,d.updated_at,p.revision AS published_revision,p.published_at FROM gasbola_private.platform_content_drafts d LEFT JOIN public.platform_content_publications p ON p.id=d.id ORDER BY d.updated_at DESC,d.id OFFSET p_offset LIMIT p_limit) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLATFORM_CONTROL_V1','userId',actor,'section',p_section,'offset',p_offset,'total',total,'counts',counts,'rows',rows);
END $function$;
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM '5e0ef5f421f75e97f4441af04c546dde' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.workspace_read_actor()'::regprocedure) IS DISTINCT FROM 'd1a7696bfdfa3dce17c74f7f340474b8' THEN RAISE EXCEPTION 'CLUB_HISTORY_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.list_my_suspended_clubs(p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); total bigint; rows jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO total FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.workspace_kind='REGULAR' AND c.status='SUSPENDED' AND m.user_id=actor AND m.status='APPROVED';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]'::jsonb) INTO rows FROM (
 SELECT c.id,c.name,c.sport,c.status,c.revision,m.role
 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.workspace_kind='REGULAR' AND c.status='SUSPENDED' AND m.user_id=actor AND m.status='APPROVED'
 ORDER BY c.name,c.id LIMIT p_limit OFFSET p_offset
 ) q;
 RETURN jsonb_build_object('contract','GASBOLA_SUSPENDED_CLUB_LIST_V1','userId',actor,'readOnly',true,'total',total,'rows',rows,'limit',p_limit,'offset',p_offset);
END $body$;
CREATE FUNCTION public.list_my_suspended_clubs(p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.list_my_suspended_clubs(p_limit,p_offset);
$body$;
REVOKE ALL ON FUNCTION public.list_my_suspended_clubs(integer,integer),gasbola_private.list_my_suspended_clubs(integer,integer) FROM PUBLIC,anon,authenticated,service_role;

SET LOCAL lock_timeout='5s';
-- GROUP identity BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.identity_media_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP identity END
-- GROUP business BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.club_business_drafts'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP business END
-- GROUP commercial BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.club_merchant_reference_registry',
 'gasbola_private.club_merchant_reviews',
 'gasbola_private.club_merchant_submissions',
 'gasbola_private.dana_referral_requests'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP commercial END
-- GROUP creative BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.creative_projects'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP creative END
-- GROUP squad BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.squad_logo_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass(rel) AND tgname='aa_lifecycle_write_fence') THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_EXISTS: %',rel; END IF;
  EXECUTE format('CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence()',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP squad END

SET LOCAL lock_timeout='5s';
-- Candidate only: add restrictive authorization for existing media writes.
-- No object mutation, no grants to storage tables, no bucket creation.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.jersey_object_allowed(text,boolean)'::regprocedure) IS DISTINCT FROM '49c94534a9f3bdd9334397dce0c07bcb'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.club_cover_object_allowed(text,boolean)'::regprocedure) IS DISTINCT FROM '5879368d7d4fd8c2785684049e454e8b'
 OR NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity)
 OR NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='gasbola-media' AND NOT public)
 THEN RAISE EXCEPTION 'MEDIA_LIFECYCLE_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.lifecycle_media_write_allowed(p_name text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE cid uuid; a uuid;
BEGIN
 -- Keep the original slot, membership and session checks. Never expand access.
 IF NOT (coalesce(gasbola_private.jersey_object_allowed(p_name,true),false) OR coalesce(gasbola_private.club_cover_object_allowed(p_name,true),false)) THEN RETURN false; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RETURN false; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RETURN false; END IF;
 cid:=split_part(p_name,'/',2)::uuid;
 a:=gasbola_private.payment_proof_actor();
 -- Revalidate AFTER taking the same shared gate used by canonical recovery.
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.id=cid AND c.workspace_kind='REGULAR' AND c.status='APPROVED'
 AND m.user_id=a AND m.status='APPROVED' AND m.role='OWNER'
 FOR SHARE OF c,m NOWAIT;
 RETURN FOUND;
EXCEPTION WHEN lock_not_available OR insufficient_privilege THEN RETURN false;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_media_write_allowed(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.lifecycle_media_write_allowed(text) TO authenticated;
CREATE POLICY gasbola_lifecycle_media_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);
CREATE POLICY gasbola_lifecycle_media_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END) WITH CHECK (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);
CREATE POLICY gasbola_lifecycle_media_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);

SET LOCAL lock_timeout='5s';
-- Candidate only. Existing actor ACL, project scope, object policies and bucket remain unchanged.
DO $guard$ BEGIN
 IF (SELECT prosrc FROM pg_proc WHERE oid='gasbola_private.creative_actor(uuid,boolean)'::regprocedure) IS DISTINCT FROM $expected$
DECLARE a uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_club IS NULL THEN RETURN a;END IF;
 IF p_write THEN
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $expected$
 THEN RAISE EXCEPTION 'CREATIVE_ACTOR_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.creative_actor(p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_club IS NULL THEN RETURN a;END IF;
 IF p_write THEN
  -- Serialize club-scoped Creative RPC and Storage authorization with suspend.
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED' USING ERRCODE='55000'; END IF;
  IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $body$;

SET LOCAL lock_timeout='5s';
-- Candidate only. Guard metadata with derived parent scope; never manipulate storage.objects.
DO $guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='gasbola_private.creative_assets'::regclass AND conname='creative_assets_project_id_fkey' AND confrelid='gasbola_private.creative_projects'::regclass AND confdeltype='r') THEN RAISE EXCEPTION 'CREATIVE_ASSET_PARENT_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.lifecycle_creative_asset_fence()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE old_project uuid; new_project uuid; pid uuid; cid uuid; club_status text;
BEGIN
 IF TG_OP<>'INSERT' THEN old_project:=OLD.project_id; END IF;
 IF TG_OP<>'DELETE' THEN new_project:=NEW.project_id; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 FOR pid IN SELECT DISTINCT x FROM unnest(ARRAY[old_project,new_project]) x WHERE x IS NOT NULL ORDER BY x LOOP
  SELECT p.club_id INTO cid FROM gasbola_private.creative_projects p WHERE p.id=pid FOR SHARE NOWAIT;
  IF NOT FOUND THEN RAISE EXCEPTION 'CREATIVE_PROJECT_SCOPE_MISSING' USING ERRCODE='23503'; END IF;
  IF cid IS NOT NULL THEN
   SELECT c.status INTO club_status FROM public.clubs c WHERE c.id=cid FOR KEY SHARE NOWAIT;
   IF NOT FOUND THEN RAISE EXCEPTION 'CLUB_SCOPE_MISSING' USING ERRCODE='23503'; END IF;
   IF club_status='SUSPENDED' THEN RAISE EXCEPTION 'CLUB_SUSPENDED_READ_ONLY' USING ERRCODE='42501'; END IF;
  END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_creative_asset_fence() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aa_lifecycle_creative_asset_fence BEFORE INSERT OR UPDATE OR DELETE ON gasbola_private.creative_assets FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_creative_asset_fence();

-- Before test-only grants/status expansion.
DO $test$ BEGIN
 IF (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname='aa_lifecycle_write_fence')<>47
 OR (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgname IN ('aa_lifecycle_root_fence','aa_lifecycle_creative_asset_fence','zz_gallery_withdraw'))<>3
 THEN RAISE EXCEPTION 'CUMULATIVE_LIFECYCLE_TRIGGER_COVERAGE'; END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_media_%' AND permissive='RESTRICTIVE')<>3 THEN RAISE EXCEPTION 'CUMULATIVE_MEDIA_POLICIES'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','gasbola_private') AND p.proname IN ('transition_platform_club','get_suspended_club_history','suspended_club_history','list_my_suspended_clubs','club_gallery','public_club_gallery','get_public_club_profile','club_gallery_core','store_validated_club_gallery') AND (has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'CUMULATIVE_DEFAULT_OFF_ACL'; END IF;
 IF (SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='public.clubs'::regclass AND conname='clubs_status_check') ILIKE '%SUSPENDED%' THEN RAISE EXCEPTION 'CUMULATIVE_STATUS_ACTIVATED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='gasbola_private.club_gallery_assets'::regclass AND relrowsecurity AND NOT has_table_privilege('anon',oid,'SELECT') AND NOT has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE')) THEN RAISE EXCEPTION 'CUMULATIVE_GALLERY_ACL'; END IF;
END $test$;
SELECT 'CUMULATIVE_LIFECYCLE_DEFAULT_OFF_PASS';

DO $verify$ BEGIN IF (SELECT md5(coalesce(string_agg(v,'|' ORDER BY v),'')) FROM (SELECT 'club:'||to_jsonb(c)::text v FROM public.clubs c UNION ALL SELECT 'storage:'||to_jsonb(o)::text FROM storage.objects o UNION ALL SELECT 'bucket:'||to_jsonb(b)::text FROM storage.buckets b) s) IS DISTINCT FROM current_setting('gasbola.install_data_fingerprint') OR (SELECT count(*) FROM gasbola_private.club_gallery_assets)<>0 OR EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND policyname LIKE 'gasbola_lifecycle_storage_operation_%') OR EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'INSTALL_DATA_OR_ACTIVATION_CHANGED'; END IF; END $verify$;
COMMIT;