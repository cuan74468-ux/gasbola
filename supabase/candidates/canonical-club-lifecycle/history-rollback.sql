BEGIN;
SET LOCAL lock_timeout='5s';
REVOKE ALL ON FUNCTION public.get_suspended_club_history(uuid,text,integer,integer),gasbola_private.suspended_club_history(uuid,text,integer,integer) FROM PUBLIC,anon,authenticated,service_role;
DROP FUNCTION public.get_suspended_club_history(uuid,text,integer,integer);
DROP FUNCTION gasbola_private.suspended_club_history(uuid,text,integer,integer);
COMMIT;
