-- Candidate installation verification, no fixture writes.
DO $verify$
BEGIN
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('public','get_platform_club_suspension_preflight'),('gasbola_private','platform_club_suspension_preflight')) AND p.pronargs=1 AND p.provolatile='s' AND p.proconfig=ARRAY['search_path=""'] AND p.prosecdef=(n.nspname='gasbola_private') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE'))<>2 THEN RAISE EXCEPTION 'SUSPENSION_PREFLIGHT_ACL'; END IF;
 -- PostgreSQL owner can execute a fenced function, but no verified admin session must be denied.
 BEGIN
  PERFORM gasbola_private.platform_club_suspension_preflight(NULL);
  RAISE EXCEPTION 'UNAUTHENTICATED_PREFLIGHT_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $verify$;
SELECT 'SUSPENSION_PREFLIGHT_FENCE_PASS';
