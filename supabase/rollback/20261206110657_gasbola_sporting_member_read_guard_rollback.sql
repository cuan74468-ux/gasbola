-- NEW | Rollback F-02 P2 only, after authorization.
-- Restore original policy set; no data changes, no table grant changes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $rollback$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('DROP POLICY IF EXISTS gb_sporting_approved_member_guard ON public.%I',t);
   EXECUTE format('DROP POLICY IF EXISTS gb_sporting_anon_deny ON public.%I',t);
 END LOOP;
END;
$rollback$;
DROP FUNCTION IF EXISTS gasbola_private.is_approved_member(uuid) RESTRICT;
COMMIT;
