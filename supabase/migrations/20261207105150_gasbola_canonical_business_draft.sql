-- Planning only: no invoice, transaction, merchant activation or ledger mutation.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.club_business_drafts(
 club_id uuid PRIMARY KEY REFERENCES public.clubs(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK(revision>0),
 draft jsonb NOT NULL CHECK(jsonb_typeof(draft)='object' AND octet_length(draft::text)<=8192),
 updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE gasbola_private.club_business_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.club_business_drafts FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.business_draft_actor(p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_write THEN
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=actor AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=actor AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN actor;
END $$;
CREATE FUNCTION gasbola_private.validate_business_draft(p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE o jsonb; seen text[]:='{}'; cat text;
BEGIN
 IF p_draft IS NULL OR jsonb_typeof(p_draft) IS DISTINCT FROM 'object' OR octet_length(p_draft::text)>8192 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023';END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_draft))<>2 OR jsonb_typeof(p_draft->'payment') IS DISTINCT FROM 'string' OR p_draft->>'payment' NOT IN ('UNDECIDED','DANA','EXISTING_QRIS','TRANSFER') OR jsonb_typeof(p_draft->'offers') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023';END IF;
 IF jsonb_array_length(p_draft->'offers')>8 THEN RAISE EXCEPTION 'INVALID_DRAFT' USING ERRCODE='22023';END IF;
 FOR o IN SELECT value FROM jsonb_array_elements(p_draft->'offers') LOOP
 IF jsonb_typeof(o) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_OFFER' USING ERRCODE='22023';END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(o))<>3 OR jsonb_typeof(o->'category') IS DISTINCT FROM 'string' OR jsonb_typeof(o->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(o->'price') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_OFFER' USING ERRCODE='22023';END IF;
 cat:=o->>'category';
 IF cat NOT IN ('MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE') OR cat=ANY(seen) OR char_length(btrim(o->>'title')) NOT BETWEEN 2 AND 80 OR char_length(o->>'title')>80 OR (o->>'price') !~ '^[0-9]{1,8}$' OR (o->>'price')::numeric>10000000 THEN RAISE EXCEPTION 'INVALID_OFFER' USING ERRCODE='22023';END IF;
 seen:=array_append(seen,cat);
 END LOOP;
 RETURN p_draft;
END $$;
CREATE FUNCTION gasbola_private.business_draft_read(p_club uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.business_draft_actor(p_club,false); r gasbola_private.club_business_drafts%ROWTYPE; old jsonb; body jsonb;
BEGIN
 SELECT * INTO r FROM gasbola_private.club_business_drafts WHERE club_id=p_club;
 IF r.revision IS NULL THEN
 old:=gasbola_private.migrated_club_setup(p_club);
 body:=CASE WHEN old->>'hasDraft'='true' THEN jsonb_build_object('payment',old->>'paymentChoice','offers',old->'offers') ELSE jsonb_build_object('payment','UNDECIDED','offers','[]'::jsonb) END;
 ELSE body:=r.draft;END IF;
 RETURN jsonb_build_object('contract','GASBOLA_BUSINESS_DRAFT_V1','clubId',p_club,'revision',coalesce(r.revision,0),'draft',gasbola_private.validate_business_draft(body),'paymentEnabled',false);
END $$;
CREATE FUNCTION gasbola_private.business_draft_write(p_club uuid,p_revision integer,p_draft jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.business_draft_actor(p_club,true); r gasbola_private.club_business_drafts%ROWTYPE; body jsonb:=gasbola_private.validate_business_draft(p_draft);
BEGIN
 IF p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 THEN RAISE EXCEPTION 'INVALID_REVISION' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('business-draft:'||p_club::text,0));
 SELECT * INTO r FROM gasbola_private.club_business_drafts WHERE club_id=p_club FOR UPDATE;
 IF coalesce(r.revision,0)<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 INSERT INTO gasbola_private.club_business_drafts(club_id,revision,draft,updated_by) VALUES(p_club,p_revision+1,body,actor)
 ON CONFLICT(club_id) DO UPDATE SET revision=excluded.revision,draft=excluded.draft,updated_by=excluded.updated_by,updated_at=clock_timestamp()
 RETURNING * INTO r;
 RETURN jsonb_build_object('contract','GASBOLA_BUSINESS_DRAFT_V1','clubId',p_club,'revision',r.revision,'draft',r.draft,'paymentEnabled',false);
END $$;
CREATE FUNCTION public.get_club_business_draft(p_club uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.business_draft_read(p_club)$$;
CREATE FUNCTION public.save_club_business_draft(p_club uuid,p_revision integer,p_draft jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.business_draft_write(p_club,p_revision,p_draft)$$;
REVOKE ALL ON FUNCTION gasbola_private.business_draft_actor(uuid,boolean),gasbola_private.validate_business_draft(jsonb),gasbola_private.business_draft_read(uuid),gasbola_private.business_draft_write(uuid,integer,jsonb),public.get_club_business_draft(uuid),public.save_club_business_draft(uuid,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.business_draft_read(uuid),gasbola_private.business_draft_write(uuid,integer,jsonb),public.get_club_business_draft(uuid),public.save_club_business_draft(uuid,integer,jsonb) TO authenticated;
COMMIT;
