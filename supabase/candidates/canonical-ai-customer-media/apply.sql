-- STEP-22 customer media quote boundary. No dispatch, reservations or policy activation.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION gasbola_private.ai_customer_media_scope(p_actor uuid,p_session uuid,p_task text,p_club uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $scope$
 SELECT coalesce(gasbola_private.ai_customer_session(p_actor,p_session)
 AND p_task IN ('identity.logo','media.video')
 AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=p_actor AND a.active)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s
 JOIN public.clubs c ON c.id=p_club
 JOIN public.club_memberships m ON m.club_id=c.id AND m.user_id=p_actor
 WHERE s.task_id=p_task AND ((s.task_id='identity.logo' AND s.capability='IMAGE' AND s.scope='OWNER')
 OR (s.task_id='media.video' AND s.capability='VIDEO' AND s.scope='CLUB'))
 AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.status='APPROVED'
 AND (m.role='OWNER' OR (s.scope='CLUB' AND m.role='MATCH_ADMIN'))),false)
$scope$;
CREATE FUNCTION gasbola_private.ai_customer_media_allowed(p_actor uuid,p_session uuid,p_task text,p_club uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $allowed$
 SELECT coalesce(gasbola_private.ai_customer_media_scope(p_actor,p_session,p_task,p_club)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_credit_price WHERE task_id=p_task AND units>0),false)
$allowed$;
CREATE FUNCTION public.customer_ai_media_quote(p_actor uuid,p_session uuid,p_task text,p_club uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $quote$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; member_role text; units integer;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role'
 OR NOT gasbola_private.ai_customer_media_allowed(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 IF g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task;
 IF NOT FOUND OR t.estimated_idr>least(g.estimated_idr_per_call,m.daily_budget_idr)
 OR t.mode IS DISTINCT FROM (CASE WHEN p_task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END)
 THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 units:=gasbola_private.ai_credit_quote_units(p_task);
 IF units IS NULL OR units<=0 THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=p_actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_CUSTOMER_MEDIA_QUOTE_V1','actor',p_actor,'sessionId',p_session,'task',p_task,'clubId',p_club,'role',member_role,'policyRevision',g.revision,'mediaRevision',m.revision,'estimatedIdr',t.estimated_idr,'creditUnits',units,'model',t.model_id,'mode',t.mode,'resolution',t.resolution,'dispatchEnabled',false,'actualBillingVerified',false);
END $quote$;
REVOKE ALL ON FUNCTION gasbola_private.ai_customer_media_scope(uuid,uuid,text,uuid),gasbola_private.ai_customer_media_allowed(uuid,uuid,text,uuid),public.customer_ai_media_quote(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_media_quote(uuid,uuid,text,uuid) TO service_role;
COMMIT;
