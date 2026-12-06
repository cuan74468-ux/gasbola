-- Candidate rollback: disable caller first; preserve committed data and receipts.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) RESTRICT;
DROP FUNCTION IF EXISTS gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) RESTRICT;
DROP FUNCTION IF EXISTS public.create_club_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) RESTRICT;
DROP FUNCTION IF EXISTS gasbola_private.create_season_atomic(uuid,uuid,text,date,date,integer,boolean,date,date,integer,integer,integer,integer,text,integer,jsonb,text,jsonb) RESTRICT;
DROP FUNCTION IF EXISTS public.edit_club_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) RESTRICT;
DROP FUNCTION IF EXISTS gasbola_private.edit_internal_game_atomic(uuid,uuid,bigint,uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb) RESTRICT;
DROP FUNCTION IF EXISTS public.get_original_request_status(uuid) RESTRICT;
DROP FUNCTION IF EXISTS gasbola_private.original_request_status(uuid) RESTRICT;
COMMIT;
