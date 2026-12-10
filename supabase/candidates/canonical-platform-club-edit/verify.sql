-- Read-only production preflight; no fixture writes or simulated accounts.
SELECT
 to_regprocedure('public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NOT NULL AS public_rpc_installed,
 to_regprocedure('gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NOT NULL AS private_rpc_installed,
 (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) AS read_contract_md5,
 (SELECT count(*) FROM gasbola_private.attendance_requests WHERE payload->>'action'='PLATFORM_CLUB_EDIT' AND result IS NOT NULL) AS committed_admin_edits,
 (SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status IN ('PENDING','APPROVED')) AS eligible_regular_clubs;
-- After installation only: authenticated and anon must be false until activation.
SELECT n.nspname,p.proname,p.prosecdef,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('public','gasbola_private') AND p.proname='edit_platform_club_identity' ORDER BY n.nspname;
