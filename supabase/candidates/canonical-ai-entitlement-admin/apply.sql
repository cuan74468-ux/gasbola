-- Candidate only. No entitlement grants, credit mutations, or activation on installation.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE gasbola_private.ai_user_entitlement ADD COLUMN revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0);
CREATE TABLE gasbola_private.ai_entitlement_admin_audit(
 admin_id uuid NOT NULL REFERENCES auth.users(id),
 request_id uuid NOT NULL,
 target_id uuid NOT NULL REFERENCES auth.users(id),
 task_id text NOT NULL REFERENCES gasbola_private.ai_skill_catalog(task_id),
 expected_revision bigint NOT NULL CHECK(expected_revision>=0),
 enabled boolean NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 3 AND 240),
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(admin_id,request_id)
);
ALTER TABLE gasbola_private.ai_entitlement_admin_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_entitlement_admin_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.ai_entitlement_admin_actor() RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE a uuid:=gasbola_private.integration_admin_actor(); s uuid;
BEGIN
 BEGIN s:=(auth.jwt()->>'session_id')::uuid; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END;
 IF current_setting('role',true) IS DISTINCT FROM 'authenticated' OR NOT gasbola_private.ai_customer_session(a,s) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $fn$;
CREATE FUNCTION gasbola_private.ai_entitlement_admin_read(p_search text,p_target uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid:=gasbola_private.ai_entitlement_admin_actor(); rows jsonb; global_enabled boolean; result jsonb;
BEGIN
 SELECT enabled INTO global_enabled FROM gasbola_private.ai_user_access_policy WHERE singleton;
 IF p_target IS NULL THEN
  IF p_search IS NULL OR char_length(trim(p_search)) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.user_id,'name',q.display_name) ORDER BY q.display_name,q.user_id),'[]'::jsonb) INTO rows FROM
   (SELECT p.user_id,p.display_name FROM public.profiles p JOIN auth.users u ON u.id=p.user_id WHERE p.user_id<>a AND NOT coalesce(u.is_anonymous,false) AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins x WHERE x.user_id=p.user_id AND x.active) AND strpos(lower(p.display_name),lower(trim(p_search)))>0 ORDER BY p.display_name,p.user_id LIMIT 20) q;
  RETURN jsonb_build_object('contract','GASBOLA_AI_ENTITLEMENT_SEARCH_V1','actor',a,'accounts',rows,'policyEnabled',global_enabled);
 END IF;
 IF p_search IS NOT NULL OR p_target=a THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('id',p.user_id,'name',p.display_name) INTO result FROM public.profiles p JOIN auth.users u ON u.id=p.user_id WHERE p.user_id=p_target AND NOT coalesce(u.is_anonymous,false) AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins x WHERE x.user_id=p.user_id AND x.active);
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT jsonb_agg(jsonb_build_object('task',s.task_id,'enabled',coalesce(e.enabled,false),'revision',coalesce(e.revision,0),'creditUnits',c.units) ORDER BY s.task_id) INTO rows FROM gasbola_private.ai_skill_catalog s LEFT JOIN gasbola_private.ai_user_entitlement e ON e.task_id=s.task_id AND e.actor_id=p_target LEFT JOIN gasbola_private.ai_credit_price c ON c.task_id=s.task_id WHERE s.task_id IN ('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan');
 RETURN jsonb_build_object('contract','GASBOLA_AI_ENTITLEMENT_ADMIN_V1','actor',a,'account',result,'policyEnabled',global_enabled,'skills',rows,'available',coalesce((SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id=p_target),0),'held',coalesce((SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id=p_target),0),'spent',coalesce((SELECT spent FROM gasbola_private.ai_credit_account WHERE actor_id=p_target),0),'paymentsEnabled',false);
END $fn$;
CREATE FUNCTION gasbola_private.ai_entitlement_admin_save(p_request uuid,p_target uuid,p_task text,p_revision bigint,p_enabled boolean,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE a uuid:=gasbola_private.ai_entitlement_admin_actor(); prior gasbola_private.ai_entitlement_admin_audit%ROWTYPE; rev bigint; old_enabled boolean; outcome jsonb; why text:=trim(p_reason);
BEGIN
 IF p_request IS NULL OR p_target IS NULL OR p_target=a OR p_task IS NULL OR p_task NOT IN ('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan') OR p_revision IS NULL OR p_revision<0 OR p_enabled IS NULL OR why IS NULL OR char_length(why) NOT BETWEEN 3 AND 240 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 -- Same lock order as customer reservation/claim. No activation or credit action here.
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 PERFORM 1 FROM gasbola_private.ai_user_access_policy WHERE singleton FOR UPDATE;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=a AND active FOR SHARE;
 IF NOT FOUND OR gasbola_private.ai_entitlement_admin_actor()<>a THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO prior FROM gasbola_private.ai_entitlement_admin_audit WHERE admin_id=a AND request_id=p_request;
 IF FOUND THEN
  IF prior.target_id<>p_target OR prior.task_id<>p_task OR prior.expected_revision<>p_revision OR prior.enabled<>p_enabled OR prior.reason<>why THEN RAISE EXCEPTION 'AI_ENTITLEMENT_REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 PERFORM 1 FROM public.profiles p JOIN auth.users u ON u.id=p.user_id WHERE p.user_id=p_target AND NOT coalesce(u.is_anonymous,false) AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins x WHERE x.user_id=p.user_id AND x.active) FOR SHARE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT revision,enabled INTO rev,old_enabled FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_target AND task_id=p_task FOR UPDATE;
 IF NOT FOUND THEN rev:=0;old_enabled:=false;END IF;
 IF rev<>p_revision THEN RAISE EXCEPTION 'AI_ENTITLEMENT_STALE' USING ERRCODE='40001';END IF;
 IF old_enabled=p_enabled THEN RAISE EXCEPTION 'AI_ENTITLEMENT_UNCHANGED' USING ERRCODE='22023';END IF;
 INSERT INTO gasbola_private.ai_user_entitlement(actor_id,task_id,enabled,revision) VALUES(p_target,p_task,p_enabled,rev+1) ON CONFLICT(actor_id,task_id) DO UPDATE SET enabled=excluded.enabled,revision=excluded.revision;
 outcome:=jsonb_build_object('contract','GASBOLA_AI_ENTITLEMENT_CHANGE_V1','target',p_target,'task',p_task,'enabled',p_enabled,'revision',rev+1,'requestId',p_request,'paymentsEnabled',false);
 INSERT INTO gasbola_private.ai_entitlement_admin_audit(admin_id,request_id,target_id,task_id,expected_revision,enabled,reason,result) VALUES(a,p_request,p_target,p_task,p_revision,p_enabled,why,outcome);
 RETURN outcome;
END $fn$;
CREATE FUNCTION public.get_ai_customer_entitlement_admin(p_search text,p_target uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$ SELECT gasbola_private.ai_entitlement_admin_read(p_search,p_target) $fn$;
CREATE FUNCTION public.save_ai_customer_entitlement_admin(p_request uuid,p_target uuid,p_task text,p_revision bigint,p_enabled boolean,p_reason text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$ SELECT gasbola_private.ai_entitlement_admin_save(p_request,p_target,p_task,p_revision,p_enabled,p_reason) $fn$;
REVOKE ALL ON FUNCTION gasbola_private.ai_entitlement_admin_actor(),gasbola_private.ai_entitlement_admin_read(text,uuid),gasbola_private.ai_entitlement_admin_save(uuid,uuid,text,bigint,boolean,text),public.get_ai_customer_entitlement_admin(text,uuid),public.save_ai_customer_entitlement_admin(uuid,uuid,text,bigint,boolean,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_entitlement_admin_read(text,uuid),gasbola_private.ai_entitlement_admin_save(uuid,uuid,text,bigint,boolean,text),public.get_ai_customer_entitlement_admin(text,uuid),public.save_ai_customer_entitlement_admin(uuid,uuid,text,bigint,boolean,text) TO authenticated;
COMMIT;
