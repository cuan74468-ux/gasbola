BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF EXISTS(SELECT 1 FROM public.clubs WHERE status='SUSPENDED') OR EXISTS(SELECT 1 FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL) THEN RAISE EXCEPTION 'LIFECYCLE_HISTORY_EXISTS_DISABLE_AND_REPAIR_FORWARD'; END IF;
END $guard$;
REVOKE ALL ON FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text),gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text) FROM PUBLIC,anon,authenticated,service_role;
DROP FUNCTION public.transition_platform_club(uuid,uuid,bigint,text,text);
DROP FUNCTION gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text);
COMMIT;
