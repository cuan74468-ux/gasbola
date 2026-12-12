BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM 'e9b89d4d5fd23a61cf04ce8024b42de3' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.platform_control_read(p_section text, p_offset integer, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); counts jsonb; rows jsonb:='[]'::jsonb; total bigint:=0;
BEGIN
 IF p_section IS NULL OR p_section NOT IN ('overview','clubs','accounts','audit','content') OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 1000000 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('accounts',(SELECT count(*) FROM auth.users WHERE NOT coalesce(is_anonymous,false)),'profiles',(SELECT count(*) FROM public.profiles),'activeClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='APPROVED'),'pendingClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='PENDING'),'suspendedClubs',(SELECT count(*) FROM public.clubs WHERE workspace_kind='REGULAR' AND status='SUSPENDED'),'activeAdmins',(SELECT count(*) FROM gasbola_private.platform_admins WHERE active),'drafts',(SELECT count(*) FROM gasbola_private.platform_content_drafts WHERE status='DRAFT')) INTO counts;
 IF p_section='clubs' THEN
 SELECT count(*) INTO total FROM public.clubs WHERE workspace_kind='REGULAR';
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.name,q.id),'[]') INTO rows FROM (SELECT c.id,c.name,c.city,c.venue,c.sport,c.status,c.revision,(SELECT count(*) FROM public.club_memberships m WHERE m.club_id=c.id AND m.status='APPROVED') AS members FROM public.clubs c WHERE c.workspace_kind='REGULAR' ORDER BY c.name,c.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='accounts' THEN
 SELECT count(*) INTO total FROM auth.users WHERE NOT coalesce(is_anonymous,false);
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.id),'[]') INTO rows FROM (SELECT u.id,p.display_name AS name,p.user_id IS NOT NULL AS has_profile,EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=u.id AND a.active) AS platform_admin,(SELECT count(*) FROM public.club_memberships m WHERE m.user_id=u.id AND m.status='APPROVED') AS memberships,CASE WHEN e.event_no IS NULL THEN 'NONE' WHEN e.action='REVOKE' THEN 'REVOKED' WHEN e.valid_until>now() THEN 'ACTIVE' ELSE 'EXPIRED' END AS service_record,e.valid_until AS service_valid_until FROM auth.users u LEFT JOIN public.profiles p ON p.user_id=u.id LEFT JOIN LATERAL (SELECT event_no,action,valid_until FROM gasbola_private.service_access_events WHERE target_id=u.id ORDER BY event_no DESC LIMIT 1) e ON true WHERE NOT coalesce(u.is_anonymous,false) ORDER BY u.id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='audit' THEN
 SELECT (SELECT count(*) FROM gasbola_private.matchday_recovery_journal)+(SELECT count(*) FROM gasbola_private.platform_content_audit)+(SELECT count(*) FROM gasbola_private.service_access_events)+(SELECT count(*) FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_EDIT','PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL) INTO total;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.source,q.request_id,q.actor_id),'[]') INTO rows FROM (
 SELECT request_id,operation,status,updated_at,source,actor_id FROM (
 SELECT request_id,rpc_name AS operation,status,updated_at,'TRANSACTION'::text AS source,actor_id FROM gasbola_private.matchday_recovery_journal
 UNION ALL SELECT request_id,'CONTENT_'||action,'COMMITTED',created_at,'CMS',actor_id FROM gasbola_private.platform_content_audit
 UNION ALL SELECT request_id,'SERVICE_'||action,'COMMITTED',created_at,'SERVICE',actor_id FROM gasbola_private.service_access_events
 UNION ALL SELECT request_id,payload->>'action','COMMITTED',created_at,'ADMIN_CLUB',actor_id FROM gasbola_private.attendance_requests WHERE payload->>'action' IN ('PLATFORM_CLUB_EDIT','PLATFORM_CLUB_SUSPEND','PLATFORM_CLUB_REACTIVATE') AND result IS NOT NULL
 ) events ORDER BY updated_at DESC,source,request_id,actor_id OFFSET p_offset LIMIT p_limit) q;
 ELSIF p_section='content' THEN
 SELECT count(*) INTO total FROM gasbola_private.platform_content_drafts;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]') INTO rows FROM (SELECT d.id,d.kind,d.title,d.body,d.status,d.revision,d.updated_at,p.revision AS published_revision,p.published_at FROM gasbola_private.platform_content_drafts d LEFT JOIN public.platform_content_publications p ON p.id=d.id ORDER BY d.updated_at DESC,d.id OFFSET p_offset LIMIT p_limit) q;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLATFORM_CONTROL_V1','userId',actor,'section',p_section,'offset',p_offset,'total',total,'counts',counts,'rows',rows);
END $function$;
DO $guard$ BEGIN IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure) IS DISTINCT FROM '5e0ef5f421f75e97f4441af04c546dde' THEN RAISE EXCEPTION 'PLATFORM_AUDIT_BASELINE_CHANGED'; END IF; END $guard$;
COMMIT;
