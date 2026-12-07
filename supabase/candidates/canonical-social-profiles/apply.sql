-- Candidate: explicit visibility to approved members of the same regular club; no public directory exposure.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $check$ BEGIN
 IF (SELECT prosrc FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_validate(text,jsonb)'::regprocedure) IS DISTINCT FROM $baseline$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); keys text[]; required_keys text[]; c uuid; req uuid;
BEGIN
 -- Use the existing server-verified entitlement. A demo workspace is read-only.
 IF gasbola_private.migrated_demo_snapshot()->>'available' = 'true' THEN
  RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';
 END IF;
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
  WHEN 'request_my_club' THEN keys:=ARRAY['p_club','p_request','p_name','p_sport','p_city','p_venue','p_format','p_caption','p_primary','p_secondary']; required_keys:=ARRAY['p_club','p_request','p_name','p_sport','p_city','p_venue','p_format'];
  WHEN 'review_club_request' THEN keys:=ARRAY['p_club','p_request','p_revision','p_approve','p_reason']; required_keys:=ARRAY['p_club','p_request','p_revision','p_approve','p_reason'];
  WHEN 'manage_club_identity' THEN keys:=ARRAY['p_club','p_request','p_revision','p_action','p_name','p_city','p_venue','p_format','p_caption','p_primary','p_secondary','p_showcase','p_capacity','p_reason']; required_keys:=ARRAY['p_club','p_request','p_revision','p_action'];
  WHEN 'manage_club_membership' THEN keys:=ARRAY['p_club','p_request','p_action','p_expected_revision','p_member','p_position','p_jersey','p_mode','p_reason']; required_keys:=ARRAY['p_club','p_request','p_action','p_expected_revision'];
  WHEN 'join_club_by_invite' THEN keys:=ARRAY['p_code','p_request','p_revision','p_position','p_jersey','p_club']; required_keys:=ARRAY['p_code','p_request','p_revision','p_position'];
  WHEN 'manage_club_role_request' THEN keys:=ARRAY['p_club','p_id','p_request','p_revision','p_action','p_member','p_role','p_approve','p_reason']; required_keys:=ARRAY['p_club','p_id','p_request','p_revision','p_action'];
  WHEN 'set_club_career_defaults' THEN keys:=ARRAY['p_club','p_request','p_revision','p_goals','p_assists']; required_keys:=ARRAY['p_club','p_request','p_revision','p_goals','p_assists'];
  WHEN 'save_canonical_player_bio' THEN keys:=ARRAY['p_request','p_revision','p_bio']; required_keys:=keys;
  WHEN 'save_canonical_club_defaults' THEN keys:=ARRAY['p_club','p_request','p_revision','p_settings']; required_keys:=keys;
  WHEN 'manage_club_agenda_guest' THEN keys:=ARRAY['p_club','p_agenda','p_request','p_action','p_expected_revision','p_guest','p_position','p_open','p_cap','p_caption','p_cost']; required_keys:=ARRAY['p_club','p_agenda','p_request','p_action','p_expected_revision'];
  WHEN 'manage_club_finance' THEN keys:=ARRAY['p_club','p_request','p_action','p_payload']; required_keys:=keys;
  ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
 END CASE;
 IF NOT(p_args ?& coalesce(required_keys,keys)) OR (p_args-keys)<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 c:=(p_args->>'p_club')::uuid;req:=(p_args->>'p_request')::uuid;
 IF p_rpc IN ('request_my_club','review_club_request','manage_club_identity','manage_club_membership','join_club_by_invite','manage_club_role_request','set_club_career_defaults') THEN
  IF req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  -- Core identity RPCs check ownership, pending status, invite and platform authority.
  -- Reservation itself only fences the verified actor; no tenant information returned.
  RETURN actor;
 END IF;
 IF p_rpc='save_canonical_player_bio' THEN
  IF req IS NULL OR p_args->>'p_revision' IS NULL OR NOT coalesce(gasbola_private.canonical_player_bio_valid(p_args->'p_bio'),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=actor) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='save_canonical_club_defaults' THEN
  IF c IS NULL OR req IS NULL OR p_args->>'p_revision' IS NULL OR NOT coalesce(gasbola_private.club_defaults_valid(p_args->'p_settings'),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.clubs cl JOIN public.club_memberships m ON m.club_id=cl.id WHERE cl.id=c AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR' AND m.user_id=actor AND m.status='APPROVED' AND m.role='OWNER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='manage_club_agenda_guest' THEN
  IF c IS NULL OR req IS NULL OR p_args->>'p_agenda' IS NULL OR p_args->>'p_expected_revision' IS NULL OR coalesce(p_args->>'p_action','') NOT IN ('CONFIGURE','APPLY','APPROVE','REJECT','WITHDRAW','REMOVE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.clubs cl WHERE cl.id=c AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action' IN ('CONFIGURE','APPROVE','REJECT','REMOVE') AND NOT EXISTS(SELECT 1 FROM public.club_memberships m WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','MATCH_ADMIN')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action'='APPLY' AND NOT EXISTS(SELECT 1 FROM public.clubs cl WHERE cl.id=c AND cl.public_showcase) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action'='WITHDRAW' AND NOT EXISTS(SELECT 1 FROM public.agenda_guests g WHERE g.club_id=c AND g.agenda_id=(p_args->>'p_agenda')::uuid AND g.id=(p_args->>'p_guest')::uuid AND g.user_id=actor) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='manage_club_finance' THEN
  IF c IS NULL OR req IS NULL OR jsonb_typeof(p_args->'p_payload') IS DISTINCT FROM 'object' OR p_args->>'p_action' NOT IN ('CREATE_CYCLE','ADD_DUE','PAY_DUE','INCOME','EXPENSE','REVERSE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','TREASURER') AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF (c IS NULL AND p_rpc<>'save_my_profile') OR req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_rpc<>'save_my_profile' AND NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND (m.role IN ('OWNER','MATCH_ADMIN') OR p_rpc='set_agenda_attendance' OR (p_rpc='manage_club_season_entry' AND p_args->>'p_action' IN ('JOIN','LEAVE'))) AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $baseline$ THEN RAISE EXCEPTION 'SOCIAL_BASELINE_0_CHANGED';END IF;
 IF (SELECT prosrc FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM $baseline$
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
   WHEN 'request_my_club' THEN SELECT public.request_my_club(a.p_club,a.p_request,a.p_name,a.p_sport,a.p_city,a.p_venue,a.p_format,a.p_caption,a.p_primary,a.p_secondary) INTO result FROM jsonb_to_record('{"p_caption":"","p_primary":"#202020","p_secondary":"#ffffff"}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_name text,p_sport text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text);
   WHEN 'review_club_request' THEN SELECT public.review_club_request(a.p_club,a.p_request,a.p_revision,a.p_approve,a.p_reason) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_approve boolean,p_reason text);
   WHEN 'manage_club_identity' THEN SELECT public.manage_club_identity(a.p_club,a.p_request,a.p_revision,a.p_action,a.p_name,a.p_city,a.p_venue,a.p_format,a.p_caption,a.p_primary,a.p_secondary,a.p_showcase,a.p_capacity,a.p_reason) INTO result FROM jsonb_to_record('{"p_name":null,"p_city":null,"p_venue":null,"p_format":null,"p_caption":null,"p_primary":null,"p_secondary":null,"p_showcase":null,"p_capacity":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_action text,p_name text,p_city text,p_venue text,p_format integer,p_caption text,p_primary text,p_secondary text,p_showcase boolean,p_capacity integer,p_reason text);
   WHEN 'manage_club_membership' THEN SELECT public.manage_club_membership(a.p_club,a.p_request,a.p_action,a.p_expected_revision,a.p_member,a.p_position,a.p_jersey,a.p_mode,a.p_reason) INTO result FROM jsonb_to_record('{"p_member":null,"p_position":null,"p_jersey":null,"p_mode":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_action text,p_expected_revision bigint,p_member uuid,p_position text,p_jersey integer,p_mode text,p_reason text);
   WHEN 'join_club_by_invite' THEN SELECT public.join_club_by_invite(a.p_code,a.p_request,a.p_revision,a.p_position,a.p_jersey,a.p_club) INTO result FROM jsonb_to_record('{"p_jersey":null,"p_club":null}'::jsonb || p_args) AS a(p_code text,p_request uuid,p_revision bigint,p_position text,p_jersey integer,p_club uuid);
   WHEN 'manage_club_role_request' THEN SELECT public.manage_club_role_request(a.p_club,a.p_id,a.p_request,a.p_revision,a.p_action,a.p_member,a.p_role,a.p_approve,a.p_reason) INTO result FROM jsonb_to_record('{"p_member":null,"p_role":null,"p_approve":null,"p_reason":""}'::jsonb || p_args) AS a(p_club uuid,p_id uuid,p_request uuid,p_revision bigint,p_action text,p_member uuid,p_role text,p_approve boolean,p_reason text);
   WHEN 'set_club_career_defaults' THEN SELECT public.set_club_career_defaults(a.p_club,a.p_request,a.p_revision,a.p_goals,a.p_assists) INTO result FROM jsonb_to_record('{}'::jsonb || p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_goals boolean,p_assists boolean);
   WHEN 'save_canonical_player_bio' THEN SELECT gasbola_private.save_canonical_player_bio(a.p_request,a.p_revision,a.p_bio) INTO result FROM jsonb_to_record(p_args) AS a(p_request uuid,p_revision bigint,p_bio jsonb);
   WHEN 'save_canonical_club_defaults' THEN SELECT gasbola_private.save_canonical_club_defaults(a.p_club,a.p_request,a.p_revision,a.p_settings) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_request uuid,p_revision bigint,p_settings jsonb);
   WHEN 'manage_club_agenda_guest' THEN SELECT public.manage_club_agenda_guest(a.p_club,a.p_agenda,a.p_request,a.p_action,a.p_expected_revision,a.p_guest,a.p_position,a.p_open,a.p_cap,a.p_caption,a.p_cost) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_expected_revision bigint,p_guest uuid,p_position text,p_open boolean,p_cap integer,p_caption text,p_cost text);
   WHEN 'manage_club_finance' THEN SELECT public.manage_club_finance(a.p_club,a.p_request,a.p_action,a.p_payload) INTO result FROM jsonb_to_record(p_args) AS a(p_club uuid,p_request uuid,p_action text,p_payload jsonb);
   ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
  END CASE;
  IF jsonb_typeof(result) IS DISTINCT FROM 'object' OR NOT (CASE WHEN p_rpc IN ('save_my_profile','request_my_club','save_canonical_player_bio') THEN EXISTS(SELECT 1 FROM gasbola_private.identity_requests ir WHERE ir.actor_id=actor AND ir.request_id=req AND jsonb_typeof(ir.result)='object') WHEN p_rpc='manage_club_finance' THEN EXISTS(SELECT 1 FROM gasbola_private.finance_requests fr WHERE fr.actor_id=actor AND fr.request_id=req AND fr.club_id=(p_args->>'p_club')::uuid AND jsonb_typeof(fr.result)='object') ELSE EXISTS(SELECT 1 FROM gasbola_private.attendance_requests ar WHERE ar.actor_id=actor AND ar.request_id=req AND jsonb_typeof(ar.result)='object') END) THEN
   RAISE EXCEPTION 'RECOVERY_RECEIPT_MISSING' USING ERRCODE='XX000';
  END IF;
  UPDATE gasbola_private.matchday_recovery_journal SET status='COMMITTED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 EXCEPTION WHEN invalid_parameter_value OR insufficient_privilege OR object_not_in_prerequisite_state OR serialization_failure OR integrity_constraint_violation THEN
  UPDATE gasbola_private.matchday_recovery_journal SET status='FAILED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=req RETURNING * INTO j;
 END;
 RETURN gasbola_private.matchday_recovery_view(j);
END $baseline$ THEN RAISE EXCEPTION 'SOCIAL_BASELINE_1_CHANGED';END IF;
END $check$;
create function gasbola_private.canonical_social_valid(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare x jsonb; plat text; u text; pattern text; seen text[]:='{}';
begin
 if jsonb_typeof(v) is distinct from 'array' then return false; end if;
 if jsonb_array_length(v)>9 then return false;end if;
 for x in select value from jsonb_array_elements(v) loop
  if jsonb_typeof(x) is distinct from 'object' or not(x ?& array['platform','url','visible']) or x-array['platform','url','visible']<>'{}'::jsonb or jsonb_typeof(x->'platform') is distinct from 'string' or jsonb_typeof(x->'url') is distinct from 'string' or char_length(x->>'url') not between 1 and 220 or jsonb_typeof(x->'visible') is distinct from 'boolean' then return false;end if;
  plat:=x->>'platform';u:=x->>'url';
  pattern:=case plat
   when 'INSTAGRAM' then '^https://(www[.])?instagram[.]com/[A-Za-z0-9_.]{1,30}/?$'
   when 'FACEBOOK' then '^https://(www[.])?facebook[.]com/([A-Za-z0-9.]{1,100}/?|profile[.]php[?]id=[0-9]{1,24})$'
   when 'TIKTOK' then '^https://(www[.])?tiktok[.]com/@[A-Za-z0-9_.]{1,30}/?$'
   when 'YOUTUBE' then '^https://(www[.])?youtube[.]com/(@[A-Za-z0-9_.-]{1,100}|(channel|c|user)/[A-Za-z0-9_.-]{1,100})/?$'
   when 'X' then '^https://(www[.])?(x|twitter)[.]com/[A-Za-z0-9_]{1,15}/?$'
   when 'THREADS' then '^https://(www[.])?threads[.](net|com)/@[A-Za-z0-9_.]{1,30}/?$'
   when 'TELEGRAM' then '^https://t[.]me/[A-Za-z0-9_]{5,32}/?$'
   when 'WHATSAPP' then '^https://whatsapp[.]com/channel/[A-Za-z0-9]{10,80}/?$'
   when 'LINKEDIN' then '^https://(www[.])?linkedin[.]com/(in|company)/[A-Za-z0-9_-]{1,100}/?$'
   else null end;
  if pattern is null or plat=any(seen) or u !~ pattern or u ~ '(^|/)[.]{1,2}(/|$)' or u ~* '^https://(www[.])?(instagram[.]com/(accounts|explore|direct|reels|stories|p)|facebook[.]com/(login|share|sharer|dialog|settings|help|watch|reel|groups)|(x|twitter)[.]com/(home|login|logout|settings|intent|search|explore|compose|i)|t[.]me/(joinchat|share|proxy|login|socks|addstickers))(/|$)' then return false;end if;
  seen:=array_append(seen,plat);
 end loop;
 return true;
end $$;

CREATE TABLE gasbola_private.canonical_profile_social(user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id),links jsonb NOT NULL CHECK(gasbola_private.canonical_social_valid(links)));
CREATE TABLE gasbola_private.canonical_club_social(club_id uuid PRIMARY KEY REFERENCES public.clubs(id),links jsonb NOT NULL CHECK(gasbola_private.canonical_social_valid(links)));
ALTER TABLE gasbola_private.canonical_profile_social ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.canonical_club_social ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.canonical_profile_social,gasbola_private.canonical_club_social FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.canonical_social_visible(v jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $body$
 SELECT coalesce(jsonb_agg(x ORDER BY x->>'platform'),'[]'::jsonb) FROM jsonb_array_elements(v) x WHERE x->'visible'='true'::jsonb
$body$;
CREATE FUNCTION gasbola_private.canonical_social_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); own jsonb; clubs jsonb; players jsonb;
BEGIN
 PERFORM gasbola_private.assert_regular_write_actor();
 SELECT links INTO own FROM gasbola_private.canonical_profile_social WHERE user_id=actor;
 SELECT coalesce(jsonb_agg(jsonb_build_object('clubId',s.club_id,'links',CASE WHEN m.role='OWNER' THEN s.links ELSE gasbola_private.canonical_social_visible(s.links) END) ORDER BY s.club_id),'[]'::jsonb) INTO clubs
 FROM gasbola_private.canonical_club_social s JOIN public.clubs c ON c.id=s.club_id JOIN public.club_memberships m ON m.club_id=c.id AND m.user_id=actor AND m.status='APPROVED'
 WHERE c.status='APPROVED' AND c.workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(jsonb_build_object('clubId',p.club_id,'playerId',p.id,'links',gasbola_private.canonical_social_visible(s.links)) ORDER BY p.id),'[]'::jsonb) INTO players
 FROM public.club_players p JOIN public.club_memberships target ON target.id=p.membership_id AND target.club_id=p.club_id AND target.status='APPROVED'
 JOIN gasbola_private.canonical_profile_social s ON s.user_id=target.user_id JOIN public.clubs c ON c.id=p.club_id
 WHERE p.status='APPROVED' AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND EXISTS(SELECT 1 FROM public.club_memberships viewer WHERE viewer.club_id=p.club_id AND viewer.user_id=actor AND viewer.status='APPROVED')
 AND gasbola_private.canonical_social_visible(s.links)<>'[]'::jsonb;
 IF jsonb_array_length(clubs)>500 OR jsonb_array_length(players)>5000 THEN RAISE EXCEPTION 'WORKSPACE_READ_LIMIT' USING ERRCODE='54000';END IF;
 RETURN jsonb_build_object('contract','GASBOLA_SOCIAL_V1','userId',actor,'own',coalesce(own,'[]'::jsonb),'clubs',clubs,'players',players);
END $body$;
CREATE FUNCTION public.get_canonical_social() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.canonical_social_read() $body$;
CREATE FUNCTION gasbola_private.save_canonical_social(p_request uuid,p_revision bigint,p_club uuid,p_links jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); v_revision bigint; prior gasbola_private.identity_requests%ROWTYPE; payload jsonb; outcome jsonb;
BEGIN
 PERFORM gasbola_private.assert_regular_write_actor();
 IF p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR NOT coalesce(gasbola_private.canonical_social_valid(p_links),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_club IS NULL THEN
  SELECT revision INTO v_revision FROM public.profiles WHERE user_id=actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 ELSE
  SELECT revision INTO v_revision FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED' AND role='OWNER' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 END IF;
 payload:=jsonb_build_object('action','CANONICAL_SOCIAL','club',p_club,'revision',p_revision,'links',p_links);
 SELECT * INTO prior FROM gasbola_private.identity_requests WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN IF prior.payload IS DISTINCT FROM payload OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;RETURN prior.result;END IF;
 IF v_revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 IF p_club IS NULL THEN
  INSERT INTO gasbola_private.canonical_profile_social(user_id,links) VALUES(actor,p_links) ON CONFLICT(user_id) DO UPDATE SET links=excluded.links;
  UPDATE public.profiles SET revision=revision+1 WHERE user_id=actor RETURNING revision INTO v_revision;
 ELSE
  INSERT INTO gasbola_private.canonical_club_social(club_id,links) VALUES(p_club,p_links) ON CONFLICT(club_id) DO UPDATE SET links=excluded.links;
  UPDATE public.clubs SET revision=revision+1 WHERE id=p_club RETURNING revision INTO v_revision;
 END IF;
 outcome:=jsonb_build_object('revision',v_revision);
 INSERT INTO gasbola_private.identity_requests(actor_id,request_id,payload,result) VALUES(actor,p_request,payload,outcome);
 RETURN outcome;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.canonical_social_valid(jsonb),gasbola_private.canonical_social_visible(jsonb),gasbola_private.canonical_social_read(),gasbola_private.save_canonical_social(uuid,bigint,uuid,jsonb),public.get_canonical_social() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.canonical_social_read(),public.get_canonical_social() TO authenticated;
ALTER TABLE gasbola_private.matchday_recovery_journal DROP CONSTRAINT matchday_recovery_journal_rpc_name_check;
ALTER TABLE gasbola_private.matchday_recovery_journal ADD CONSTRAINT matchday_recovery_journal_rpc_name_check CHECK(rpc_name IN ('create_club_internal_game_atomic','create_club_season_atomic','edit_club_internal_game_atomic','save_my_profile','manage_club_manual_roster','set_agenda_attendance','set_agenda_state','set_club_season_state','manage_club_season_entry','manage_club_season_absence','add_manual_player_to_club_season','save_club_agenda','save_club_season','manage_club_matchday','finalize_club_match','edit_club_competition_teams','edit_club_fixture_schedule','save_club_agenda_plan','save_club_season_plan','manage_club_formation_draft','generate_club_competition','manage_club_fixture_replacement','record_club_external_match','set_club_session_motm','request_my_club','review_club_request','manage_club_identity','manage_club_membership','join_club_by_invite','manage_club_role_request','set_club_career_defaults','manage_club_finance','manage_club_agenda_guest','save_canonical_club_defaults','save_canonical_player_bio','save_canonical_social'));
CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_validate(p_rpc text,p_args jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); keys text[]; required_keys text[]; c uuid; req uuid;
BEGIN
 -- Use the existing server-verified entitlement. A demo workspace is read-only.
 IF gasbola_private.migrated_demo_snapshot()->>'available' = 'true' THEN
  RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';
 END IF;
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
  WHEN 'request_my_club' THEN keys:=ARRAY['p_club','p_request','p_name','p_sport','p_city','p_venue','p_format','p_caption','p_primary','p_secondary']; required_keys:=ARRAY['p_club','p_request','p_name','p_sport','p_city','p_venue','p_format'];
  WHEN 'review_club_request' THEN keys:=ARRAY['p_club','p_request','p_revision','p_approve','p_reason']; required_keys:=ARRAY['p_club','p_request','p_revision','p_approve','p_reason'];
  WHEN 'manage_club_identity' THEN keys:=ARRAY['p_club','p_request','p_revision','p_action','p_name','p_city','p_venue','p_format','p_caption','p_primary','p_secondary','p_showcase','p_capacity','p_reason']; required_keys:=ARRAY['p_club','p_request','p_revision','p_action'];
  WHEN 'manage_club_membership' THEN keys:=ARRAY['p_club','p_request','p_action','p_expected_revision','p_member','p_position','p_jersey','p_mode','p_reason']; required_keys:=ARRAY['p_club','p_request','p_action','p_expected_revision'];
  WHEN 'join_club_by_invite' THEN keys:=ARRAY['p_code','p_request','p_revision','p_position','p_jersey','p_club']; required_keys:=ARRAY['p_code','p_request','p_revision','p_position'];
  WHEN 'manage_club_role_request' THEN keys:=ARRAY['p_club','p_id','p_request','p_revision','p_action','p_member','p_role','p_approve','p_reason']; required_keys:=ARRAY['p_club','p_id','p_request','p_revision','p_action'];
  WHEN 'set_club_career_defaults' THEN keys:=ARRAY['p_club','p_request','p_revision','p_goals','p_assists']; required_keys:=ARRAY['p_club','p_request','p_revision','p_goals','p_assists'];
  WHEN 'save_canonical_social' THEN keys:=ARRAY['p_request','p_revision','p_club','p_links']; required_keys:=keys;
  WHEN 'save_canonical_player_bio' THEN keys:=ARRAY['p_request','p_revision','p_bio']; required_keys:=keys;
  WHEN 'save_canonical_club_defaults' THEN keys:=ARRAY['p_club','p_request','p_revision','p_settings']; required_keys:=keys;
  WHEN 'manage_club_agenda_guest' THEN keys:=ARRAY['p_club','p_agenda','p_request','p_action','p_expected_revision','p_guest','p_position','p_open','p_cap','p_caption','p_cost']; required_keys:=ARRAY['p_club','p_agenda','p_request','p_action','p_expected_revision'];
  WHEN 'manage_club_finance' THEN keys:=ARRAY['p_club','p_request','p_action','p_payload']; required_keys:=keys;
  ELSE RAISE EXCEPTION 'RPC_NOT_ALLOWED' USING ERRCODE='42501';
 END CASE;
 IF NOT(p_args ?& coalesce(required_keys,keys)) OR (p_args-keys)<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 c:=(p_args->>'p_club')::uuid;req:=(p_args->>'p_request')::uuid;
 IF p_rpc IN ('request_my_club','review_club_request','manage_club_identity','manage_club_membership','join_club_by_invite','manage_club_role_request','set_club_career_defaults') THEN
  IF req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  -- Core identity RPCs check ownership, pending status, invite and platform authority.
  -- Reservation itself only fences the verified actor; no tenant information returned.
  RETURN actor;
 END IF;
 IF p_rpc='save_canonical_social' THEN
  IF req IS NULL OR p_args->>'p_revision' IS NULL OR NOT coalesce(gasbola_private.canonical_social_valid(p_args->'p_links'),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF c IS NULL THEN
   IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=actor) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM public.clubs cl JOIN public.club_memberships m ON m.club_id=cl.id WHERE cl.id=c AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR' AND m.user_id=actor AND m.status='APPROVED' AND m.role='OWNER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  END IF;RETURN actor;
 END IF;
 IF p_rpc='save_canonical_player_bio' THEN
  IF req IS NULL OR p_args->>'p_revision' IS NULL OR NOT coalesce(gasbola_private.canonical_player_bio_valid(p_args->'p_bio'),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=actor) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='save_canonical_club_defaults' THEN
  IF c IS NULL OR req IS NULL OR p_args->>'p_revision' IS NULL OR NOT coalesce(gasbola_private.club_defaults_valid(p_args->'p_settings'),false) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.clubs cl JOIN public.club_memberships m ON m.club_id=cl.id WHERE cl.id=c AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR' AND m.user_id=actor AND m.status='APPROVED' AND m.role='OWNER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='manage_club_agenda_guest' THEN
  IF c IS NULL OR req IS NULL OR p_args->>'p_agenda' IS NULL OR p_args->>'p_expected_revision' IS NULL OR coalesce(p_args->>'p_action','') NOT IN ('CONFIGURE','APPLY','APPROVE','REJECT','WITHDRAW','REMOVE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.clubs cl WHERE cl.id=c AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action' IN ('CONFIGURE','APPROVE','REJECT','REMOVE') AND NOT EXISTS(SELECT 1 FROM public.club_memberships m WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','MATCH_ADMIN')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action'='APPLY' AND NOT EXISTS(SELECT 1 FROM public.clubs cl WHERE cl.id=c AND cl.public_showcase) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF p_args->>'p_action'='WITHDRAW' AND NOT EXISTS(SELECT 1 FROM public.agenda_guests g WHERE g.club_id=c AND g.agenda_id=(p_args->>'p_agenda')::uuid AND g.id=(p_args->>'p_guest')::uuid AND g.user_id=actor) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF p_rpc='manage_club_finance' THEN
  IF c IS NULL OR req IS NULL OR jsonb_typeof(p_args->'p_payload') IS DISTINCT FROM 'object' OR p_args->>'p_action' NOT IN ('CREATE_CYCLE','ADD_DUE','PAY_DUE','INCOME','EXPENSE','REVERSE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND m.role IN ('OWNER','TREASURER') AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  RETURN actor;
 END IF;
 IF (c IS NULL AND p_rpc<>'save_my_profile') OR req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_rpc<>'save_my_profile' AND NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND (m.role IN ('OWNER','MATCH_ADMIN') OR p_rpc='set_agenda_attendance' OR (p_rpc='manage_club_season_entry' AND p_args->>'p_action' IN ('JOIN','LEAVE'))) AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $body$;
CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_execute(p_rpc text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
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
END $body$;
COMMIT;
