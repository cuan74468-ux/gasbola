BEGIN;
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
COMMIT;
