-- Disable caller first. Retain history; refuse rollback with any open reservation.
BEGIN;
DO $body$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.matchday_recovery_journal WHERE status='PENDING') THEN RAISE EXCEPTION 'PENDING_RECOVERY_EXISTS'; END IF; END $body$;
DROP FUNCTION public.matchday_recovery_reserve(text,jsonb);
DROP FUNCTION gasbola_private.matchday_recovery_reserve(text,jsonb);
DROP FUNCTION public.matchday_recovery_execute(text,jsonb);
DROP FUNCTION gasbola_private.matchday_recovery_execute(text,jsonb);
DROP FUNCTION public.matchday_recovery_inspect(uuid);
DROP FUNCTION gasbola_private.matchday_recovery_inspect(uuid);
DROP FUNCTION public.matchday_recovery_cancel(uuid);
DROP FUNCTION gasbola_private.matchday_recovery_cancel(uuid);
DROP FUNCTION gasbola_private.matchday_recovery_validate(text,jsonb);
DROP FUNCTION gasbola_private.matchday_recovery_view(gasbola_private.matchday_recovery_journal);
GRANT EXECUTE ON FUNCTION public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid),
 gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid),
 public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb),
 gasbola_private.create_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb),
 public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb),
 gasbola_private.edit_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text),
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
 gasbola_private.set_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) TO authenticated;
COMMIT;
