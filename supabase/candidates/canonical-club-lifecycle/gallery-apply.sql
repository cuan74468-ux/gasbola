BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only: bounded canonical gallery, no public bucket, all RPCs fenced.
CREATE TABLE gasbola_private.club_gallery_assets(
 club_id uuid NOT NULL REFERENCES public.clubs(id),
 id uuid NOT NULL,
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
 caption text NOT NULL CHECK(char_length(caption)<=160),
 jpeg bytea NOT NULL CHECK(octet_length(jpeg) BETWEEN 20 AND 100000 AND substring(jpeg from 1 for 2)=decode('ffd8','hex') AND substring(jpeg from octet_length(jpeg)-1 for 2)=decode('ffd9','hex')),
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,id)
);
ALTER TABLE gasbola_private.club_gallery_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.club_gallery_assets FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER aa_lifecycle_write_fence BEFORE INSERT OR UPDATE OR DELETE ON gasbola_private.club_gallery_assets FOR EACH ROW EXECUTE FUNCTION gasbola_private.lifecycle_club_row_fence();
CREATE FUNCTION gasbola_private.gallery_withdraw() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF OLD.public_showcase AND (NOT NEW.public_showcase OR NEW.status<>'APPROVED') THEN
  UPDATE gasbola_private.club_gallery_assets SET published=false,revision=revision+1 WHERE club_id=OLD.id AND published;
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER zz_gallery_withdraw BEFORE UPDATE ON public.clubs FOR EACH ROW EXECUTE FUNCTION gasbola_private.gallery_withdraw();
CREATE FUNCTION gasbola_private.club_gallery_core(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.workspace_read_actor(); c public.clubs%ROWTYPE; m public.club_memberships%ROWTYPE; r gasbola_private.club_gallery_assets%ROWTYPE; b bytea; rows jsonb;
BEGIN
 IF p_club IS NULL OR p_op IS NULL OR p_op NOT IN ('LIST','ADD','PUBLISH','WITHDRAW','DELETE') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op<>'LIST' THEN
  IF current_setting('transaction_isolation')<>'read committed' OR NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
  SELECT * INTO c FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR' FOR UPDATE NOWAIT;
 ELSE
  SELECT * INTO c FROM public.clubs WHERE id=p_club AND status='APPROVED' AND workspace_kind='REGULAR';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op<>'LIST' THEN
  SELECT * INTO m FROM public.club_memberships WHERE club_id=p_club AND user_id=a AND status='APPROVED' FOR SHARE NOWAIT;
 ELSE
  SELECT * INTO m FROM public.club_memberships WHERE club_id=p_club AND user_id=a AND status='APPROVED';
 END IF;
 IF NOT FOUND OR (p_op<>'LIST' AND m.role<>'OWNER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_op='LIST' THEN
  IF p_id IS NOT NULL OR p_revision IS NOT NULL OR p_caption IS NOT NULL OR p_jpeg IS NOT NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 ELSE
  IF p_id IS NULL OR p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT * INTO r FROM gasbola_private.club_gallery_assets WHERE club_id=p_club AND id=p_id FOR UPDATE;
  IF p_op='ADD' THEN
   IF p_revision<>0 OR p_caption IS NULL OR char_length(p_caption)>160 OR p_jpeg IS NULL OR char_length(p_jpeg) NOT BETWEEN 28 AND 133336 OR p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   b:=decode(p_jpeg,'base64');
   IF replace(encode(b,'base64'),chr(10),'')<>p_jpeg OR octet_length(b) NOT BETWEEN 20 AND 100000 OR substring(b from 1 for 2)<>decode('ffd8','hex') OR substring(b from octet_length(b)-1 for 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023'; END IF;
   IF r.id IS NOT NULL THEN
    IF r.caption IS DISTINCT FROM p_caption OR r.jpeg IS DISTINCT FROM b THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
   ELSE
    IF (SELECT count(*) FROM gasbola_private.club_gallery_assets WHERE club_id=p_club)>=12 THEN RAISE EXCEPTION 'GALLERY_QUOTA' USING ERRCODE='55000'; END IF;
    INSERT INTO gasbola_private.club_gallery_assets(club_id,id,caption,jpeg) VALUES(p_club,p_id,p_caption,b);
   END IF;
  ELSE
   IF p_caption IS NOT NULL OR p_jpeg IS NOT NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   IF r.id IS NULL OR r.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
   IF p_op='PUBLISH' AND NOT c.public_showcase THEN RAISE EXCEPTION 'SHOWCASE_REQUIRED' USING ERRCODE='55000'; END IF;
   IF p_op='DELETE' THEN
    IF r.published THEN RAISE EXCEPTION 'WITHDRAW_FIRST' USING ERRCODE='55000'; END IF;
    DELETE FROM gasbola_private.club_gallery_assets WHERE club_id=p_club AND id=p_id;
   ELSE
    UPDATE gasbola_private.club_gallery_assets SET published=(p_op='PUBLISH'),revision=revision+1 WHERE club_id=p_club AND id=p_id;
   END IF;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'revision',g.revision,'caption',g.caption,'jpeg',replace(encode(g.jpeg,'base64'),chr(10),''),'published',g.published) ORDER BY g.created_at DESC,g.id),'[]') INTO rows FROM gasbola_private.club_gallery_assets g WHERE g.club_id=p_club AND (m.role='OWNER' OR (g.published AND c.public_showcase));
 RETURN jsonb_build_object('contract','GASBOLA_CLUB_GALLERY_V1','clubId',p_club,'owner',m.role='OWNER','showcase',c.public_showcase,'rows',rows);
END $body$;
-- Only a server-validated upload may call ADD. No authenticated grant on the core.
REVOKE ALL ON FUNCTION gasbola_private.club_gallery_core(uuid,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.club_gallery(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF p_op='ADD' THEN RAISE EXCEPTION 'VALIDATED_UPLOAD_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN gasbola_private.club_gallery_core(p_club,p_op,p_id,p_revision,p_caption,p_jpeg);
END $body$;
-- The Edge Function verifies the bearer with Supabase Auth and passes its session
-- (never caller-supplied actor/session fields). Recheck live session, demo, club and owner in DB.
-- Session claims are transaction-local and restored; no user can invoke this worker.
CREATE FUNCTION public.store_validated_club_gallery(p_actor uuid,p_session uuid,p_club uuid,p_id uuid,p_caption text,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE old_claims text:=current_setting('request.jwt.claims',true); old_sub text:=current_setting('request.jwt.claim.sub',true); result jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_session IS NULL OR NOT EXISTS(
  SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>statement_timestamp())
 ) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'session_id',p_session,'is_anonymous',false)::text,true);
 PERFORM set_config('request.jwt.claim.sub',p_actor::text,true);
 result:=gasbola_private.club_gallery_core(p_club,'ADD',p_id,0,p_caption,p_jpeg);
 PERFORM set_config('request.jwt.claims',coalesce(old_claims,''),true);
 PERFORM set_config('request.jwt.claim.sub',coalesce(old_sub,''),true);
 RETURN result;
END $body$;
REVOKE ALL ON FUNCTION public.store_validated_club_gallery(uuid,uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.club_gallery(p_club uuid,p_op text,p_id uuid,p_revision integer,p_caption text,p_jpeg text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.club_gallery(p_club,p_op,p_id,p_revision,p_caption,p_jpeg) $body$;
CREATE FUNCTION gasbola_private.public_club_gallery(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',g.id,'caption',g.caption,'jpeg',replace(encode(g.jpeg,'base64'),chr(10),'')) ORDER BY g.created_at DESC,g.id),'[]') FROM gasbola_private.club_gallery_assets g JOIN public.clubs c ON c.id=g.club_id WHERE g.club_id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND c.public_showcase AND g.published
$body$;
CREATE FUNCTION public.public_club_gallery(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.public_club_gallery(p_club) $body$;
REVOKE ALL ON FUNCTION gasbola_private.gallery_withdraw(),gasbola_private.club_gallery(uuid,text,uuid,integer,text,text),public.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.public_club_gallery(uuid),public.public_club_gallery(uuid) FROM PUBLIC,anon,authenticated,service_role;
-- Explicit allowlist for anonymous visitors; no base table privileges or private schema grant.
CREATE FUNCTION public.get_public_club_profile(p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT coalesce((SELECT jsonb_build_object('contract','GASBOLA_PUBLIC_CLUB_V1','club',jsonb_build_object('id',c.id,'name',c.name,'sport',c.sport,'city',c.city,'caption',c.caption),'photos',gasbola_private.public_club_gallery(c.id)) FROM public.clubs c WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND c.public_showcase),jsonb_build_object('contract','GASBOLA_PUBLIC_CLUB_V1','club',NULL,'photos','[]'::jsonb))
$body$;
REVOKE ALL ON FUNCTION public.get_public_club_profile(uuid) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
