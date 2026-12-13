-- Trusted gateway will supply actor and session; no authenticated caller can invoke these RPCs.
-- No execution policy, admin grants, or existing ledger balance changed at installation.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE gasbola_private.ai_gateway_jobs ADD COLUMN access_origin text NOT NULL DEFAULT 'ADMIN_PILOT' CHECK(access_origin IN ('ADMIN_PILOT','CUSTOMER'));
CREATE FUNCTION gasbola_private.ai_customer_session(p_actor uuid,p_session uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $session$
 SELECT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id JOIN public.profiles p ON p.user_id=u.id WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>clock_timestamp()))
$session$;
CREATE FUNCTION gasbola_private.ai_customer_text_allowed(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $allowed$
 SELECT coalesce(gasbola_private.ai_customer_session(p_actor,p_session)
 AND p_task IN ('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan')
 AND gasbola_private.ai_gateway_scope(p_actor,p_task,p_club)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_credit_price WHERE task_id=p_task AND units>0),false)
$allowed$;
-- Serialize entitlement/policy changes with admission and claim. Global execution policy is locked first by caller.
CREATE FUNCTION gasbola_private.ai_customer_text_lock(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $lock$
BEGIN
 PERFORM 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_price WHERE task_id=p_task AND units>0 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE OF s,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_club IS NOT NULL THEN
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND m.user_id=p_actor AND m.status='APPROVED' AND c.status='APPROVED' AND c.workspace_kind='REGULAR' FOR SHARE OF c,m;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 END IF;
 IF NOT gasbola_private.ai_customer_text_allowed(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
END $lock$;
CREATE FUNCTION gasbola_private.ai_customer_text_quote(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=p_actor; cfg gasbola_private.ai_execution_policy%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE; member_role text;
BEGIN
 IF NOT gasbola_private.ai_customer_text_allowed(actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT';
 IF NOT FOUND OR p.model_id='' OR p.daily_calls<=0 OR p.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=p_task AND provider_id=cfg.provider_id;
 IF NOT FOUND OR task_policy.estimated_idr>cfg.estimated_idr_per_call OR task_policy.max_tokens>cfg.max_tokens THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 IF gasbola_private.ai_credit_quote_units(p_task)<=0 THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('contract','GASBOLA_AI_QUOTE_V1','actor',actor,'task',p_task,'clubId',p_club,'role',member_role,'provider',p.provider_id,'model',task_policy.model_id,'maxTokens',task_policy.max_tokens,'policyRevision',cfg.revision,'providerRevision',p.revision,'estimatedIdr',task_policy.estimated_idr,'creditUnits',gasbola_private.ai_credit_quote_units(p_task),'actualBillingVerified',false);
END $body$;
CREATE FUNCTION gasbola_private.ai_customer_text_reserve(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=p_actor; sess uuid:=p_session; cfg gasbola_private.ai_execution_policy%ROWTYPE; provider gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE; j gasbola_private.ai_gateway_jobs%ROWTYPE; day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; provider_total bigint; provider_calls bigint; user_calls bigint;
BEGIN
 IF sess IS NULL OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_customer_text_allowed(actor,sess,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 PERFORM gasbola_private.ai_customer_text_lock(actor,sess,p_task,p_club);
 IF p_credit_units IS NULL OR p_credit_units<=0 THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF j.access_origin<>'CUSTOMER' OR j.session_id<>sess OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.provider_revision IS DISTINCT FROM p_provider_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',true);
 END IF;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO provider FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT' FOR SHARE;
 IF NOT FOUND OR provider.model_id='' OR provider.daily_calls<=0 OR provider.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=p_task AND provider_id=cfg.provider_id;
 IF NOT FOUND OR task_policy.estimated_idr>cfg.estimated_idr_per_call OR task_policy.max_tokens>cfg.max_tokens THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF cfg.revision IS DISTINCT FROM p_policy_revision OR provider.revision IS DISTINCT FROM p_provider_revision OR task_policy.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(estimated_idr),0),coalesce(sum(estimated_idr) FILTER(WHERE provider_id=provider.provider_id),0),count(*) FILTER(WHERE provider_id=provider.provider_id),count(*) FILTER(WHERE actor_id=actor)
 INTO total,provider_total,provider_calls,user_calls FROM gasbola_private.ai_gateway_jobs WHERE budget_day=day;
 SELECT total+coalesce(sum(m.estimated_idr),0),user_calls+count(*) FILTER(WHERE m.actor_id=actor) INTO total,user_calls FROM gasbola_private.ai_media_jobs m WHERE m.budget_day=day;
 IF total+task_policy.estimated_idr>cfg.daily_budget_idr OR provider_total+task_policy.estimated_idr>provider.daily_budget_idr OR provider_calls>=provider.daily_calls OR user_calls>=cfg.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_gateway_jobs(actor_id,request_id,session_id,club_id,task_id,skill_version,input_digest,provider_id,model_id,provider_revision,policy_revision,max_tokens,estimated_idr,credit_units,budget_day,status,access_origin)
 SELECT actor,p_request,sess,p_club,p_task,version,p_digest,provider.provider_id,task_policy.model_id,provider.revision,cfg.revision,task_policy.max_tokens,task_policy.estimated_idr,p_credit_units,day,'RESERVED','CUSTOMER' FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task RETURNING * INTO j;
 RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',false);
END $body$;
CREATE OR REPLACE FUNCTION gasbola_private.ai_gateway_claim(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE cfg gasbola_private.ai_execution_policy%ROWTYPE;j gasbola_private.ai_gateway_jobs%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE;
BEGIN
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.status<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'status',j.status);END IF;
 IF NOT cfg.enabled OR cfg.revision<>j.policy_revision OR cfg.provider_id<>j.provider_id OR j.created_at<clock_timestamp()-interval '5 minutes' OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR NOT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=j.session_id AND s.user_id=j.actor_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND NOT coalesce(u.is_anonymous,false)) OR (j.access_origin='ADMIN_PILOT' AND (NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=j.actor_id AND a.active) OR NOT gasbola_private.ai_gateway_scope(j.actor_id,j.task_id,j.club_id))) OR (j.access_origin='CUSTOMER' AND NOT gasbola_private.ai_customer_text_allowed(j.actor_id,j.session_id,j.task_id,j.club_id)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.access_origin='CUSTOMER' THEN
  PERFORM gasbola_private.ai_customer_text_lock(j.actor_id,j.session_id,j.task_id,j.club_id);
  IF j.credit_units<=0 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='TEXT' AND e.request_id=j.request_id AND e.kind='HOLD' AND e.units=j.credit_units) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=j.provider_id FOR SHARE;
 IF NOT FOUND OR p.revision<>j.provider_revision THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=j.task_id AND provider_id=j.provider_id;
 IF NOT FOUND OR task_policy.model_id<>j.model_id OR task_policy.max_tokens<>j.max_tokens OR task_policy.estimated_idr<>j.estimated_idr THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_gateway_jobs SET status='RUNNING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'clubId',j.club_id,'provider',j.provider_id,'model',j.model_id,'maxTokens',j.max_tokens,'inputDigest',j.input_digest,'estimatedIdr',j.estimated_idr,'status','RUNNING');
END $body$;
-- The owner may recover their own reservation metadata after revocation. Never reveal club output without current scope.
CREATE FUNCTION gasbola_private.ai_customer_text_status(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $status$
DECLARE j gasbola_private.ai_gateway_jobs%ROWTYPE;
BEGIN
 IF NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER';
 IF NOT FOUND THEN RETURN jsonb_build_object('status','NOT_FOUND');END IF;
 RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'estimatedIdr',j.estimated_idr,'reviewRequired',true,'actualBillingVerified',false,'output',CASE WHEN gasbola_private.ai_gateway_scope(p_actor,j.task_id,j.club_id) THEN j.output ELSE NULL END);
END $status$;
CREATE FUNCTION gasbola_private.ai_customer_text_cancel(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $cancel$
DECLARE j gasbola_private.ai_gateway_jobs%ROWTYPE;
BEGIN
 IF NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER' FOR UPDATE;
 IF NOT FOUND OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.status='RESERVED' THEN UPDATE gasbola_private.ai_gateway_jobs SET status='CANCELLED',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request; j.status:='CANCELLED';END IF;
 RETURN jsonb_build_object('requestId',p_request,'modality','TEXT','state',j.status,'cancelled',j.status='CANCELLED','actualBillingVerified',false);
END $cancel$;
CREATE FUNCTION gasbola_private.ai_customer_text_history(p_actor uuid,p_session uuid,p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $history$
DECLARE jobs jsonb;
BEGIN
 IF NOT gasbola_private.ai_customer_session(p_actor,p_session) OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 OR p_task IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'status',j.status,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs FROM (SELECT * FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club AND access_origin='CUSTOMER' ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $history$;
CREATE FUNCTION public.customer_ai_text_quote(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $rpc$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF; RETURN gasbola_private.ai_customer_text_quote(p_actor,p_session,p_task,p_club);END $rpc$;
CREATE FUNCTION public.customer_ai_text_reserve(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE plpgsql  SECURITY DEFINER SET search_path='' AS $rpc$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF; RETURN gasbola_private.ai_customer_text_reserve(p_actor,p_session,p_request,p_task,p_club,p_digest,p_policy_revision,p_provider_revision,p_estimate,p_credit_units);END $rpc$;
CREATE FUNCTION public.customer_ai_text_status(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $rpc$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF; RETURN gasbola_private.ai_customer_text_status(p_actor,p_session,p_request);END $rpc$;
CREATE FUNCTION public.customer_ai_text_cancel(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql  SECURITY DEFINER SET search_path='' AS $rpc$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF; RETURN gasbola_private.ai_customer_text_cancel(p_actor,p_session,p_request);END $rpc$;
CREATE FUNCTION public.customer_ai_text_history(p_actor uuid,p_session uuid,p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $rpc$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF; RETURN gasbola_private.ai_customer_text_history(p_actor,p_session,p_task,p_club,p_limit);END $rpc$;
REVOKE ALL ON FUNCTION gasbola_private.ai_customer_session(uuid,uuid),gasbola_private.ai_customer_text_allowed(uuid,uuid,text,uuid),gasbola_private.ai_customer_text_lock(uuid,uuid,text,uuid),gasbola_private.ai_customer_text_quote(uuid,uuid,text,uuid),gasbola_private.ai_customer_text_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),gasbola_private.ai_customer_text_status(uuid,uuid,uuid),gasbola_private.ai_customer_text_cancel(uuid,uuid,uuid),gasbola_private.ai_customer_text_history(uuid,uuid,text,uuid,integer),public.customer_ai_text_quote(uuid,uuid,text,uuid),public.customer_ai_text_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.customer_ai_text_status(uuid,uuid,uuid),public.customer_ai_text_cancel(uuid,uuid,uuid),public.customer_ai_text_history(uuid,uuid,text,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_text_quote(uuid,uuid,text,uuid),public.customer_ai_text_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.customer_ai_text_status(uuid,uuid,uuid),public.customer_ai_text_cancel(uuid,uuid,uuid),public.customer_ai_text_history(uuid,uuid,text,uuid,integer) TO service_role;
COMMIT;
