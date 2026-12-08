-- Candidate only. Requires separate approval for production. No changes to roles, club status, payment or provider execution. Publication is explicit and versioned.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.platform_content_drafts(
 id uuid PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('HERO','ANNOUNCEMENT','FAQ','CLOSING','OTHER')),
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120), body text NOT NULL CHECK(char_length(body)<=1200),
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ARCHIVED')), revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- Public projection contains only deliberately published text, never drafts or actor identity.
CREATE TABLE public.platform_content_publications(
 id uuid PRIMARY KEY REFERENCES gasbola_private.platform_content_drafts(id),
 kind text NOT NULL CHECK(kind IN ('HERO','ANNOUNCEMENT','FAQ','CLOSING','OTHER')),
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 120),body text NOT NULL CHECK(char_length(body)<=1200),
 revision bigint NOT NULL CHECK(revision>=0),published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.platform_content_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_content_publications FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.platform_content_publications TO anon,authenticated;
CREATE POLICY platform_content_published_read ON public.platform_content_publications FOR SELECT TO anon,authenticated USING (true);
CREATE UNIQUE INDEX platform_content_singleton_slot ON public.platform_content_publications(kind) WHERE kind IN ('HERO','CLOSING');
CREATE TABLE gasbola_private.platform_content_audit(
 actor_id uuid NOT NULL REFERENCES auth.users(id),request_id uuid NOT NULL,content_id uuid NOT NULL REFERENCES gasbola_private.platform_content_drafts(id),
 action text NOT NULL CHECK(action IN ('SAVE','ARCHIVE','RESTORE','PUBLISH','UNPUBLISH')), expected_revision bigint NOT NULL,
 input jsonb NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(actor_id,request_id)
);
ALTER TABLE gasbola_private.platform_content_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.platform_content_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.platform_content_drafts,gasbola_private.platform_content_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.platform_control_read(p_section text,p_offset integer,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); counts jsonb; rows jsonb:='[]'::jsonb; total bigint:=0;
BEGIN
 IF p_section IS NULL OR p_section NOT IN ('overview','clubs','accounts','audit','content') OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('accounts',(SELECT count(*) FROM auth.users WHERE NOT coalesce(is_anonymous,false)),'profiles',(SELECT count(*) FROM public.profiles),'activeClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='APPROVED'),'pendingClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='PENDING'),'activeAdmins',(SELECT count(*) FROM gasbola_private.platform_admins WHERE active),'drafts',(SELECT count(*) FROM gasbola_private.platform_content_drafts WHERE status='DRAFT')) INTO counts;
 IF p_section='clubs' THEN
 SELECT count(*) INTO total FROM public.clubs WHERE workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM (SELECT c.id,c.name,c.city,c.sport,c.status,(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='APPROVED') AS members FROM public.clubs c WHERE c.workspace_kind='REGULAR' ORDER BY c.name,c.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='accounts' THEN
 SELECT count(*) INTO total FROM auth.users WHERE NOT coalesce(is_anonymous,false);
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (SELECT u.id,p.display_name AS name,p.user_id IS NOT NULL AS has_profile,EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=u.id AND a.active) AS platform_admin,(SELECT count(*) FROM public.club_memberships m WHERE m.user_id=u.id AND m.status='APPROVED') AS memberships FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id WHERE NOT coalesce(u.is_anonymous,false) ORDER BY u.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='audit' THEN
 SELECT (SELECT count(*) FROM gasbola_private.matchday_recovery_journal)+(SELECT count(*) FROM gasbola_private.platform_content_audit) INTO total;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.source,q.request_id,q.actor_id),'[]') INTO rows FROM (
 SELECT request_id,operation,status,updated_at,source,actor_id FROM (
 SELECT request_id,rpc_name AS operation,status,updated_at,'TRANSACTION'::text AS source,actor_id FROM gasbola_private.matchday_recovery_journal
 UNION ALL SELECT request_id,'CONTENT_'||action,'COMMITTED',created_at,'CMS',actor_id FROM gasbola_private.platform_content_audit
 ) events ORDER BY updated_at DESC,source,request_id,actor_id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='content' THEN
 SELECT count(*) INTO total FROM gasbola_private.platform_content_drafts;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]') INTO rows FROM (SELECT d.id,d.kind,d.title,d.body,d.status,d.revision,d.updated_at,p.revision AS published_revision,p.published_at FROM gasbola_private.platform_content_drafts d LEFT JOIN public.platform_content_publications p ON p.id=d.id ORDER BY d.updated_at DESC,d.id OFFSET p_offset LIMIT p_limit) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLATFORM_CONTROL_V1','userId',actor,'section',p_section,'offset',p_offset,'total',total,'counts',counts,'rows',rows);
END $$;
CREATE FUNCTION gasbola_private.platform_content_save(p_action text,p_id uuid,p_request uuid,p_revision bigint,p_kind text,p_title text,p_body text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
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
CREATE FUNCTION public.get_platform_control(p_section text,p_offset integer DEFAULT 0,p_limit integer DEFAULT 20) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.platform_control_read(p_section,p_offset,p_limit) $$;
CREATE FUNCTION public.save_platform_content(p_action text,p_id uuid,p_request uuid,p_revision bigint,p_kind text,p_title text,p_body text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.platform_content_save(p_action,p_id,p_request,p_revision,p_kind,p_title,p_body) $$;
REVOKE ALL ON FUNCTION gasbola_private.platform_control_read(text,integer,integer),gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text),public.get_platform_control(text,integer,integer),public.save_platform_content(text,uuid,uuid,bigint,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.platform_control_read(text,integer,integer),gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text),public.get_platform_control(text,integer,integer),public.save_platform_content(text,uuid,uuid,bigint,text,text,text) TO authenticated;
COMMIT;
