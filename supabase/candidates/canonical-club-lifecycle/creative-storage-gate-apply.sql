BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only. Existing actor ACL, project scope, object policies and bucket remain unchanged.
DO $guard$ BEGIN
 IF (SELECT prosrc FROM pg_proc WHERE oid='gasbola_private.creative_actor(uuid,boolean)'::regprocedure) IS DISTINCT FROM $expected$
DECLARE a uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_club IS NULL THEN RETURN a;END IF;
 IF p_write THEN
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $expected$
 THEN RAISE EXCEPTION 'CREATIVE_ACTOR_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.creative_actor(p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_club IS NULL THEN RETURN a;END IF;
 IF p_write THEN
  -- Serialize club-scoped Creative RPC and Storage authorization with suspend.
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'READ_COMMITTED_REQUIRED' USING ERRCODE='55000'; END IF;
  IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $body$;
COMMIT;
