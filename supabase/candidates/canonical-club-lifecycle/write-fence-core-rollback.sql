BEGIN;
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
COMMIT;
