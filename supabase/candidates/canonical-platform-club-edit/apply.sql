BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only. No live installation or authorization in this repository change.
DO $guard$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM '0b366a3520e3864635e0f87c2653f97c' THEN RAISE EXCEPTION 'PLATFORM_READ_BASELINE_CHANGED';END IF;
 IF to_regprocedure('public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NOT NULL OR to_regprocedure('gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NOT NULL THEN RAISE EXCEPTION 'EDIT_RPC_EXISTS';END IF;
END $guard$;
CREATE FUNCTION gasbola_private.edit_platform_club_identity(p_club uuid,p_request uuid,p_revision bigint,p_name text,p_city text,p_venue text,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); c public.clubs%ROWTYPE; prior gasbola_private.attendance_requests%ROWTYPE;
 nm text:=btrim(p_name); ct text:=btrim(p_city); vn text:=btrim(p_venue); why text:=btrim(p_reason); intent jsonb; previous jsonb; receipt jsonb;
BEGIN
 IF p_club IS NULL OR p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR nm IS NULL OR char_length(nm) NOT BETWEEN 2 AND 80 OR ct IS NULL OR char_length(ct) NOT BETWEEN 2 AND 80 OR vn IS NULL OR char_length(vn) NOT BETWEEN 2 AND 80 OR why IS NULL OR char_length(why) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':platform-club-edit:'||p_request::text,0));
 intent:=jsonb_build_object('action','PLATFORM_CLUB_EDIT','club',p_club,'revision',p_revision,'name',nm,'city',ct,'venue',vn,'reason',why);
 SELECT * INTO prior FROM gasbola_private.attendance_requests WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.club_id<>p_club OR prior.payload IS DISTINCT FROM intent OR prior.result IS NULL THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 SELECT * INTO c FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF c.status NOT IN ('PENDING','APPROVED') THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='55000';END IF;
 IF c.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 previous:=jsonb_build_object('name',c.name,'city',c.city,'venue',c.venue,'revision',c.revision);
 INSERT INTO gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) VALUES(actor,p_request,p_club,intent) ON CONFLICT(actor_id,request_id) DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
 UPDATE public.clubs SET name=nm,city=ct,venue=vn,revision=revision+1 WHERE id=p_club RETURNING * INTO c;
 receipt:=jsonb_build_object('contract','GASBOLA_PLATFORM_CLUB_EDIT_V1','userId',actor,'clubId',c.id,'requestId',p_request,'revision',c.revision,'name',c.name,'city',c.city,'venue',c.venue,'status',c.status,'previous',previous);
 UPDATE gasbola_private.attendance_requests SET result=receipt WHERE actor_id=actor AND request_id=p_request;
 RETURN receipt;
END $body$;
CREATE FUNCTION public.edit_platform_club_identity(p_club uuid,p_request uuid,p_revision bigint,p_name text,p_city text,p_venue text,p_reason text)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$
 SELECT gasbola_private.edit_platform_club_identity(p_club,p_request,p_revision,p_name,p_city,p_venue,p_reason);
$body$;
REVOKE ALL ON FUNCTION public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text),gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION gasbola_private.platform_control_read(p_section text,p_offset integer,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); counts jsonb; rows jsonb:='[]'::jsonb; total bigint:=0;
BEGIN
 IF p_section IS NULL OR p_section NOT IN ('overview','clubs','accounts','audit','content') OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('accounts',(SELECT count(*) FROM auth.users WHERE NOT coalesce(is_anonymous,false)),'profiles',(SELECT count(*) FROM public.profiles),'activeClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='APPROVED'),'pendingClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='PENDING'),'activeAdmins',(SELECT count(*) FROM gasbola_private.platform_admins WHERE active),'drafts',(SELECT count(*) FROM gasbola_private.platform_content_drafts WHERE status='DRAFT')) INTO counts;
 IF p_section='clubs' THEN
 SELECT count(*) INTO total FROM public.clubs WHERE workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM (SELECT c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='APPROVED') AS members FROM public.clubs c WHERE c.workspace_kind='REGULAR' ORDER BY c.name,c.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='accounts' THEN
 SELECT count(*) INTO total FROM auth.users WHERE NOT coalesce(is_anonymous,false);
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (SELECT u.id,p.display_name AS name,p.user_id IS NOT NULL AS has_profile,EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=u.id AND a.active) AS platform_admin,(SELECT count(*) FROM public.club_memberships m WHERE m.user_id=u.id AND m.status='APPROVED') AS memberships,CASE WHEN e.event_no IS NULL THEN 'NONE' WHEN e.action='REVOKE' THEN 'REVOKED' WHEN e.valid_until>now() THEN 'ACTIVE' ELSE 'EXPIRED' END AS service_record,e.valid_until AS service_valid_until FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id LEFT JOIN LATERAL (SELECT event_no,action,valid_until FROM gasbola_private.service_access_events WHERE target_id=u.id ORDER BY event_no DESC LIMIT 1) e ON true WHERE NOT coalesce(u.is_anonymous,false) ORDER BY u.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='audit' THEN
 SELECT (SELECT count(*) FROM gasbola_private.matchday_recovery_journal)+(SELECT count(*) FROM gasbola_private.platform_content_audit)+(SELECT count(*) FROM gasbola_private.service_access_events)+(SELECT count(*) FROM gasbola_private.attendance_requests WHERE payload->>'action'='PLATFORM_CLUB_EDIT' AND result IS NOT NULL) INTO total;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.source,q.request_id,q.actor_id),'[]') INTO rows FROM (
 SELECT request_id,operation,status,updated_at,source,actor_id FROM (
 SELECT request_id,rpc_name AS operation,status,updated_at,'TRANSACTION'::text AS source,actor_id FROM gasbola_private.matchday_recovery_journal
 UNION ALL SELECT request_id,'CONTENT_'||action,'COMMITTED',created_at,'CMS',actor_id FROM gasbola_private.platform_content_audit
 UNION ALL SELECT request_id,'SERVICE_'||action,'COMMITTED',created_at,'SERVICE',actor_id FROM gasbola_private.service_access_events
 UNION ALL SELECT request_id,'PLATFORM_CLUB_EDIT','COMMITTED',created_at,'ADMIN_CLUB',actor_id FROM gasbola_private.attendance_requests WHERE payload->>'action'='PLATFORM_CLUB_EDIT' AND result IS NOT NULL
 ) events ORDER BY updated_at DESC,source,request_id,actor_id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='content' THEN
 SELECT count(*) INTO total FROM gasbola_private.platform_content_drafts;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]') INTO rows FROM (SELECT d.id,d.kind,d.title,d.body,d.status,d.revision,d.updated_at,p.revision AS published_revision,p.published_at FROM gasbola_private.platform_content_drafts d LEFT JOIN public.platform_content_publications p ON p.id=d.id ORDER BY d.updated_at DESC,d.id OFFSET p_offset LIMIT p_limit) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLATFORM_CONTROL_V1','userId',actor,'section',p_section,'offset',p_offset,'total',total,'counts',counts,'rows',rows);
END $$;
-- Default OFF: separate grant/activation and frontend candidate require approval.
COMMIT;
