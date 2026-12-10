BEGIN;
SET LOCAL lock_timeout='5s';
-- Only candidate functions are removed. No club data, receipts, policies or histories touched.
REVOKE ALL ON FUNCTION public.get_platform_club_suspension_preflight(uuid),gasbola_private.platform_club_suspension_preflight(uuid) FROM PUBLIC,anon,authenticated,service_role;
DROP FUNCTION public.get_platform_club_suspension_preflight(uuid);
DROP FUNCTION gasbola_private.platform_club_suspension_preflight(uuid);
COMMIT;
