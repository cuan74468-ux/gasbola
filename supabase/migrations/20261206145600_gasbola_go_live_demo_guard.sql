BEGIN;
SET LOCAL lock_timeout='5s';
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
 IF (c IS NULL AND p_rpc<>'save_my_profile') OR req IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_rpc<>'save_my_profile' AND NOT EXISTS(SELECT 1 FROM public.club_memberships m JOIN public.clubs cl ON cl.id=m.club_id WHERE m.club_id=c AND m.user_id=actor AND m.status='APPROVED' AND (m.role IN ('OWNER','MATCH_ADMIN') OR p_rpc='set_agenda_attendance' OR (p_rpc='manage_club_season_entry' AND p_args->>'p_action' IN ('JOIN','LEAVE'))) AND cl.status='APPROVED' AND cl.workspace_kind='REGULAR') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 RETURN actor;
END $body$;
COMMIT;
