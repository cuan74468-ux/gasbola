BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only: add restrictive authorization for existing media writes.
-- No object mutation, no grants to storage tables, no bucket creation.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.jersey_object_allowed(text,boolean)'::regprocedure) IS DISTINCT FROM '49c94534a9f3bdd9334397dce0c07bcb'
 OR (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.club_cover_object_allowed(text,boolean)'::regprocedure) IS DISTINCT FROM '5879368d7d4fd8c2785684049e454e8b'
 OR NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity)
 OR NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='gasbola-media' AND NOT public)
 THEN RAISE EXCEPTION 'MEDIA_LIFECYCLE_BASELINE_CHANGED'; END IF;
END $guard$;
CREATE FUNCTION gasbola_private.lifecycle_media_write_allowed(p_name text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE cid uuid; a uuid;
BEGIN
 -- Keep the original slot, membership and session checks. Never expand access.
 IF NOT (coalesce(gasbola_private.jersey_object_allowed(p_name,true),false) OR coalesce(gasbola_private.club_cover_object_allowed(p_name,true),false)) THEN RETURN false; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RETURN false; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RETURN false; END IF;
 cid:=split_part(p_name,'/',2)::uuid;
 a:=gasbola_private.payment_proof_actor();
 -- Revalidate AFTER taking the same shared gate used by canonical recovery.
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.id=cid AND c.workspace_kind='REGULAR' AND c.status='APPROVED'
 AND m.user_id=a AND m.status='APPROVED' AND m.role='OWNER'
 FOR SHARE OF c,m NOWAIT;
 RETURN FOUND;
EXCEPTION WHEN lock_not_available OR insufficient_privilege THEN RETURN false;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.lifecycle_media_write_allowed(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.lifecycle_media_write_allowed(text) TO authenticated;
CREATE POLICY gasbola_lifecycle_media_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);
CREATE POLICY gasbola_lifecycle_media_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END) WITH CHECK (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);
CREATE POLICY gasbola_lifecycle_media_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (CASE WHEN bucket_id='gasbola-media' THEN gasbola_private.lifecycle_media_write_allowed(name) ELSE true END);
COMMIT;
