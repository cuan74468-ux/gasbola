BEGIN;
SET LOCAL lock_timeout='5s';
-- Execute only after explicit Owner approval and verified installation/CI.
DO $guard$ BEGIN
 IF to_regprocedure('public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL OR to_regprocedure('gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL THEN RAISE EXCEPTION 'BACKEND_NOT_INSTALLED';END IF;
 IF has_function_privilege('anon','public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)','EXECUTE') OR has_function_privilege('anon','gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'UNSAFE_ACL';END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE oid='gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)'::regprocedure AND prosecdef AND prosrc LIKE '%PLATFORM_CLUB_EDIT%' AND prosrc LIKE '%integration_admin_actor%' AND prosrc LIKE '%FOR UPDATE%') THEN RAISE EXCEPTION 'UNEXPECTED_BACKEND';END IF;
END $guard$;
GRANT EXECUTE ON FUNCTION public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text),gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text) TO authenticated;
COMMIT;
