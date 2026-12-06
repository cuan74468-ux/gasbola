-- Candidate rollback: disable caller first; preserve committed data and receipts.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP FUNCTION IF EXISTS public.create_club_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) RESTRICT;
DROP FUNCTION IF EXISTS gasbola_private.create_internal_game_atomic(uuid,timestamptz,text,integer,integer,boolean,integer,integer,integer,integer,integer,text,integer,jsonb,uuid) RESTRICT;
COMMIT;
