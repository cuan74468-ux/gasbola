-- Bounded identity thumbnails only, not an asset library. Keep migrated originals immutable.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.identity_media_slots(
 kind text NOT NULL CHECK(kind IN ('PROFILE','CLUB')),
 subject_id uuid NOT NULL,
 user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 club_id uuid REFERENCES public.clubs(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK(revision>0),
 jpeg bytea CHECK(jpeg IS NULL OR (octet_length(jpeg) BETWEEN 20 AND 40000 AND substring(jpeg from 1 for 2)=decode('ffd8','hex') AND substring(jpeg from octet_length(jpeg)-1 for 2)=decode('ffd9','hex'))),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(kind,subject_id),
 CHECK((kind='PROFILE' AND user_id IS NOT NULL AND subject_id=user_id AND club_id IS NULL) OR (kind='CLUB' AND club_id IS NOT NULL AND subject_id=club_id AND user_id IS NULL))
);
ALTER TABLE gasbola_private.identity_media_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.identity_media_slots FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.identity_media_subject(p_kind text,p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_kind='PROFILE' AND p_club IS NULL THEN RETURN actor;END IF;
 IF p_kind IS DISTINCT FROM 'CLUB' OR p_club IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_write THEN
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=actor AND m.status='APPROVED' AND m.role='OWNER' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND m.user_id=actor AND ((c.status='APPROVED' AND m.status='APPROVED') OR (c.status='PENDING' AND m.status='PENDING' AND m.role='OWNER'));
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN p_club;
END $$;
CREATE FUNCTION gasbola_private.identity_media_read(p_kind text,p_club uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target uuid:=gasbola_private.identity_media_subject(p_kind,p_club,false); r gasbola_private.identity_media_slots%ROWTYPE;
BEGIN
 SELECT * INTO r FROM gasbola_private.identity_media_slots WHERE kind=p_kind AND subject_id=target;
 RETURN jsonb_build_object('contract','GASBOLA_IDENTITY_MEDIA_V1','kind',p_kind,'subjectId',target,'revision',coalesce(r.revision,0),'jpeg',replace(encode(r.jpeg,'base64'),chr(10),''));
END $$;
CREATE FUNCTION gasbola_private.identity_media_write(p_kind text,p_club uuid,p_revision integer,p_jpeg text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target uuid:=gasbola_private.identity_media_subject(p_kind,p_club,true); r gasbola_private.identity_media_slots%ROWTYPE; body bytea;
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_jpeg IS NOT NULL THEN
  IF char_length(p_jpeg) NOT BETWEEN 28 AND 53336 OR p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023';END IF;
  body:=decode(p_jpeg,'base64');
  IF octet_length(body) NOT BETWEEN 20 AND 40000 OR substring(body from 1 for 2)<>decode('ffd8','hex') OR substring(body from octet_length(body)-1 for 2)<>decode('ffd9','hex') OR replace(encode(body,'base64'),chr(10),'')<>p_jpeg THEN RAISE EXCEPTION 'INVALID_MEDIA' USING ERRCODE='22023';END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('identity-media:'||p_kind||':'||target::text,0));
 SELECT * INTO r FROM gasbola_private.identity_media_slots WHERE kind=p_kind AND subject_id=target FOR UPDATE;
 IF coalesce(r.revision,0)<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 INSERT INTO gasbola_private.identity_media_slots(kind,subject_id,user_id,club_id,revision,jpeg)
 VALUES(p_kind,target,CASE WHEN p_kind='PROFILE' THEN target END,CASE WHEN p_kind='CLUB' THEN target END,p_revision+1,body)
 ON CONFLICT(kind,subject_id) DO UPDATE SET revision=excluded.revision,jpeg=excluded.jpeg,updated_at=clock_timestamp()
 RETURNING * INTO r;
 RETURN jsonb_build_object('contract','GASBOLA_IDENTITY_MEDIA_V1','kind',p_kind,'subjectId',target,'revision',r.revision,'jpeg',replace(encode(r.jpeg,'base64'),chr(10),''));
END $$;
CREATE FUNCTION public.get_identity_media(p_kind text,p_club uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.identity_media_read(p_kind,p_club) $$;
CREATE FUNCTION public.save_identity_media(p_kind text,p_club uuid,p_revision integer,p_jpeg text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.identity_media_write(p_kind,p_club,p_revision,p_jpeg) $$;
REVOKE ALL ON FUNCTION gasbola_private.identity_media_subject(text,uuid,boolean),gasbola_private.identity_media_read(text,uuid),gasbola_private.identity_media_write(text,uuid,integer,text),public.get_identity_media(text,uuid),public.save_identity_media(text,uuid,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.identity_media_read(text,uuid),gasbola_private.identity_media_write(text,uuid,integer,text),public.get_identity_media(text,uuid),public.save_identity_media(text,uuid,integer,text) TO authenticated;
COMMIT;
