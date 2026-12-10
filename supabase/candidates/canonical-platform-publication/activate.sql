BEGIN;
SET LOCAL lock_timeout='5s';
-- Explicitly approved activation only. No publication is created here.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure) IS DISTINCT FROM '9fa2637d8fdee8449d9719698ed9d0c7' THEN RAISE EXCEPTION 'CMS_BASELINE_CHANGED';END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='platform_content_publications')<>1 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='platform_content_publications' AND policyname='platform_content_published_read' AND qual IN ('true','false')) THEN RAISE EXCEPTION 'CMS_POLICY_CHANGED';END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.platform_content_publications'::regclass) OR has_table_privilege('anon','public.platform_content_publications','INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated','public.platform_content_publications','INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'CMS_UNSAFE_ACL';END IF;
 IF EXISTS(SELECT 1 FROM public.platform_content_publications) THEN RAISE EXCEPTION 'WITHDRAW_PRIOR_PUBLICATIONS_FIRST';END IF;
END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.platform_content_save(p_action text,p_id uuid,p_request uuid,p_revision bigint,p_kind text,p_title text,p_body text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); old gasbola_private.platform_content_drafts%ROWTYPE; prior gasbola_private.platform_content_audit%ROWTYPE; args jsonb; result jsonb;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('SAVE','ARCHIVE','RESTORE','PUBLISH','UNPUBLISH') OR p_id IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_revision< -1 OR p_kind IS NULL OR p_kind NOT IN ('HERO','ANNOUNCEMENT','FAQ','CLOSING','OTHER') OR p_title IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 2 AND 120 OR p_body IS NULL OR char_length(p_body)>1200 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':platform-content:'||p_request::text,0));
 args:=jsonb_build_object('action',p_action,'id',p_id,'revision',p_revision,'kind',p_kind,'title',btrim(p_title),'body',p_body);
 SELECT * INTO prior FROM gasbola_private.platform_content_audit WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN IF prior.input IS DISTINCT FROM args THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;RETURN prior.result;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('platform-content:'||p_id::text,0));
 SELECT * INTO old FROM gasbola_private.platform_content_drafts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN
  IF p_action<>'SAVE' OR p_revision<>-1 THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
  INSERT INTO gasbola_private.platform_content_drafts(id,kind,title,body) VALUES(p_id,p_kind,btrim(p_title),p_body) RETURNING * INTO old;
 ELSE
  IF old.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
  IF (p_action IN ('SAVE','ARCHIVE','PUBLISH','UNPUBLISH') AND old.status<>'DRAFT') OR (p_action='RESTORE' AND old.status<>'ARCHIVED') THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='55000';END IF;
  IF p_action<>'SAVE' AND (old.kind,old.title,old.body) IS DISTINCT FROM (p_kind,btrim(p_title),p_body) THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
  IF p_action='PUBLISH' THEN
   -- Serialize all publication changes and bound total public records.
   PERFORM pg_advisory_xact_lock(hashtextextended('platform-content-publish',0));
   IF EXISTS(SELECT 1 FROM public.platform_content_publications p WHERE p.kind=p_kind AND p.id<>p_id AND p_kind IN ('HERO','CLOSING')) THEN RAISE EXCEPTION 'SLOT_OCCUPIED' USING ERRCODE='55000';END IF;
   IF NOT EXISTS(SELECT 1 FROM public.platform_content_publications p WHERE p.id=p_id) AND (SELECT count(*) FROM public.platform_content_publications)>=50 THEN RAISE EXCEPTION 'PUBLICATION_LIMIT' USING ERRCODE='55000';END IF;
   INSERT INTO public.platform_content_publications(id,kind,title,body,revision) VALUES(p_id,p_kind,btrim(p_title),p_body,p_revision+1)
   ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,title=excluded.title,body=excluded.body,revision=excluded.revision,published_at=clock_timestamp();
  ELSIF p_action IN ('UNPUBLISH','ARCHIVE') THEN
   PERFORM pg_advisory_xact_lock(hashtextextended('platform-content-publish',0));
   DELETE FROM public.platform_content_publications WHERE id=p_id;
  END IF;
  UPDATE gasbola_private.platform_content_drafts SET kind=p_kind,title=btrim(p_title),body=p_body,status=CASE WHEN p_action='ARCHIVE' THEN 'ARCHIVED' ELSE 'DRAFT' END,revision=revision+1,updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO old;
 END IF;
 result:=jsonb_build_object('contract','GASBOLA_PLATFORM_CONTENT_V1','userId',actor,'id',old.id,'revision',old.revision,'status',old.status);
 INSERT INTO gasbola_private.platform_content_audit(actor_id,request_id,content_id,action,expected_revision,input,result) VALUES(actor,p_request,p_id,p_action,p_revision,args,result);
 RETURN result;
END $$;
ALTER POLICY platform_content_published_read ON public.platform_content_publications USING (true);
COMMIT;
