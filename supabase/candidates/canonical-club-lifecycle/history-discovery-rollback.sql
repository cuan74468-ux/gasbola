BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION public.list_my_suspended_clubs(integer,integer);
DROP FUNCTION gasbola_private.list_my_suspended_clubs(integer,integer);
COMMIT;
