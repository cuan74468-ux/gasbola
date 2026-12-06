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
COMMIT;
