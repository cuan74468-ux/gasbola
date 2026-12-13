BEGIN;
SET LOCAL lock_timeout='5s';
-- Emergency rollback ONLY while activation remains off and no history exists.
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') OR EXISTS(SELECT 1 FROM gasbola_private.club_gallery_assets) OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL) THEN RAISE EXCEPTION 'HISTORY_EXISTS_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'SUSPENDED_CLUBS_EXIST_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
DROP TRIGGER aa_lifecycle_creative_asset_fence ON gasbola_private.creative_assets;
DROP FUNCTION gasbola_private.lifecycle_creative_asset_fence();

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT prosrc FROM pg_proc WHERE oid='gasbola_private.creative_actor(uuid,boolean)'::regprocedure) IS DISTINCT FROM $expected$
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
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $body$;

SET LOCAL lock_timeout='5s';
DROP POLICY gasbola_lifecycle_media_insert ON storage.objects;
DROP POLICY gasbola_lifecycle_media_update ON storage.objects;
DROP POLICY gasbola_lifecycle_media_delete ON storage.objects;
DROP FUNCTION gasbola_private.lifecycle_media_write_allowed(text);

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'SUSPENDED_CLUBS_EXIST_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
-- GROUP identity BEGIN
DO $fence$
DECLARE rel text;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.identity_media_slots'] LOOP
  IF to_regclass(rel) IS NULL THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_TABLE_MISSING: %',rel; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass(rel) AND attname='club_id' AND atttypid='uuid'::regtype AND NOT attisdropped) THEN RAISE EXCEPTION 'LIFECYCLE_FENCE_SCOPE_CHANGED: %',rel; END IF;
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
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
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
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
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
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
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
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
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
 END LOOP;
END $fence$;
-- GROUP squad END

SET LOCAL lock_timeout='5s';
DROP FUNCTION public.list_my_suspended_clubs(integer,integer);
DROP FUNCTION gasbola_private.list_my_suspended_clubs(integer,integer);

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM '5e0ef5f421f75e97f4441af04c546dde' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.platform_control_read(p_section text, p_offset integer, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); counts jsonb; rows jsonb:='[]'::jsonb; total bigint:=0;
BEGIN
 IF p_section IS NULL OR p_section NOT IN ('overview','clubs','accounts','audit','content') OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('accounts',(SELECT count(*) FROM auth.users WHERE NOT coalesce(is_anonymous,false)),'profiles',(SELECT count(*) FROM public.profiles),'activeClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='APPROVED'),'pendingClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='PENDING'),'activeAdmins',(SELECT count(*) FROM gasbola_private.platform_admins WHERE active),'drafts',(SELECT count(*) FROM gasbola_private.platform_content_drafts WHERE status='DRAFT')) INTO counts;
 IF p_section='clubs' THEN
 SELECT count(*) INTO total FROM public.clubs WHERE workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM (SELECT c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='APPROVED') AS members FROM public.clubs c WHERE c.workspace_kind='REGULAR' ORDER BY c.name,c.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='accounts' THEN
 SELECT count(*) INTO total FROM auth.users WHERE NOT coalesce(is_anonymous,false);
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (SELECT u.id,p.display_name AS name,p.user_id IS NOT NULL AS has_profile,EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=u.id AND a.active) AS platform_admin,(SELECT count(*) FROM public.club_memberships m WHERE m.user_id=u.id AND m.status='APPROVED') AS memberships,CASE WHEN e.event_no IS NULL THEN 'NONE' WHEN e.action='REVOKE' THEN 'REVOKED' WHEN e.valid_until>now() THEN 'ACTIVE' ELSE 'EXPIRED' END AS service_record,e.valid_until AS service_valid_until FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id LEFT JOIN LATERAL (SELECT event_no,action,valid_until FROM gasbola_private.service_access_events WHERE target_id=u.id ORDER BY event_no DESC LIMIT 1) e ON true WHERE NOT coalesce(u.is_anonymous,false) ORDER BY u.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='audit' THEN
 SELECT (SELECT count(*) FROM gasbola_private.matchday_recovery_journal)+(SELECT count(*) FROM gasbola_private.platform_content_audit)+(SELECT count(*) FROM gasbola_private.service_access_events)+(SELECT count(*) FROM gasbola_private.attendance_requests WHERE payload->>'action'='PLATFORM_CLUB_EDIT' AND result IS NOT NULL) INTO total;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.source,q.request_id,q.actor_id),'[]') INTO rows FROM (
 SELECT request_id,operation,status,updated_at,source,actor_id FROM (
 SELECT request_id,rpc_name AS operation,status,updated_at,'TRANSACTION'::text AS source,actor_id FROM gasbola_private.matchday_recovery_journal
 UNION ALL SELECT request_id,'CONTENT_'||action,'COMMITTED',created_at,'CMS',actor_id FROM gasbola_private.platform_content_audit
 UNION ALL SELECT request_id,'SERVICE_'||action,'COMMITTED',created_at,'SERVICE',actor_id FROM gasbola_private.service_access_events
 UNION ALL SELECT request_id,'PLATFORM_CLUB_EDIT','COMMITTED',created_at,'ADMIN_CLUB',actor_id FROM gasbola_private.attendance_requests WHERE payload->>'action'='PLATFORM_CLUB_EDIT' AND result IS NOT NULL
 ) events ORDER BY updated_at DESC,source,request_id,actor_id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='content' THEN
 SELECT count(*) INTO total FROM gasbola_private.platform_content_drafts;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]') INTO rows FROM (SELECT d.id,d.kind,d.title,d.body,d.status,d.revision,d.updated_at,p.revision AS published_revision,p.published_at FROM gasbola_private.platform_content_drafts d LEFT JOIN public.platform_content_publications p ON p.id=d.id ORDER BY d.updated_at DESC,d.id OFFSET p_offset LIMIT p_limit) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLATFORM_CONTROL_V1','userId',actor,'section',p_section,'offset',p_offset,'total',total,'counts',counts,'rows',rows);
END $function$;
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM 'e9b89d4d5fd23a61cf04ce8024b42de3' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.club_gallery_assets) THEN RAISE EXCEPTION 'GALLERY_HISTORY_EXISTS_DISABLE_ACCESS_INSTEAD'; END IF; END $guard$;
DROP TRIGGER zz_gallery_withdraw ON public.clubs;
DROP FUNCTION public.get_public_club_profile(uuid);
DROP FUNCTION public.public_club_gallery(uuid),gasbola_private.public_club_gallery(uuid),public.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.gallery_withdraw();
DROP FUNCTION public.store_validated_club_gallery(uuid,uuid,uuid,uuid,text,text);
DROP FUNCTION gasbola_private.club_gallery_core(uuid,text,uuid,integer,text,text);
DROP TABLE gasbola_private.club_gallery_assets;

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') THEN RAISE EXCEPTION 'SUSPENDED_CLUBS_EXIST_DISABLE_AND_REPAIR_FORWARD'; END IF; END $guard$;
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
  EXECUTE format('DROP TRIGGER aa_lifecycle_write_fence ON %s',to_regclass(rel));
 END LOOP;
END $fence$;
DROP TRIGGER aa_lifecycle_root_fence ON public.clubs;
DROP FUNCTION gasbola_private.lifecycle_club_root_fence();
DROP FUNCTION gasbola_private.lifecycle_club_row_fence();

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL) THEN RAISE EXCEPTION 'LIFECYCLE_HISTORY_EXISTS_DISABLE_AND_REPAIR_FORWARD'; END IF;
END $guard$;
REVOKE ALL ON FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text),gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text) FROM PUBLIC,anon,authenticated,service_role;
DROP FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text);
DROP FUNCTION gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text);

SET LOCAL lock_timeout='5s';
REVOKE ALL ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) FROM PUBLIC,anon,authenticated,service_role;
DROP FUNCTION public.get_suspended_club_history(uuid,text,integer,integer);
DROP FUNCTION gasbola_private.suspended_club_history(uuid,text,integer,integer);

SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM 'b203affcf172652cb5f86780fde93c0b' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_execute'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '945e8006acae245811837ff78b320588' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_reserve'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_execute(p_rpc text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
END $function$;

CREATE OR REPLACE FUNCTION gasbola_private.matchday_recovery_reserve(p_rpc text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.matchday_recovery_validate(p_rpc,p_args); req uuid:=(p_args->>'p_request')::uuid; c uuid:=(p_args->>'p_club')::uuid; digest bytea:=sha256(convert_to(p_args::text,'UTF8')); j gasbola_private.matchday_recovery_journal%ROWTYPE;
BEGIN
 -- New club may not exist yet; invitations need not reveal a club ID.
 IF p_rpc IN ('request_my_club','review_club_request','manage_club_identity','manage_club_membership','join_club_by_invite','manage_club_role_request','set_club_career_defaults') THEN c:=NULL; END IF;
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
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_execute(text,jsonb)'::regprocedure) IS DISTINCT FROM '785865be804989f07bd99fe3610c2ec8' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_execute'; END IF;
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.matchday_recovery_reserve(text,jsonb)'::regprocedure) IS DISTINCT FROM '59ebe7bac58b0c405feafc99cd5043e6' THEN RAISE EXCEPTION 'RECOVERY_LIFECYCLE_BASELINE_CHANGED:matchday_recovery_reserve'; END IF;
END $guard$;

COMMIT;
