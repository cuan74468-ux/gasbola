-- Candidate only. Depends on user entitlement, customer text, media quote and open-job fence.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $preflight$ BEGIN
 IF to_regclass('gasbola_private.ai_media_one_open_scope_idx') IS NULL THEN RAISE EXCEPTION 'MEDIA_OPEN_JOB_FENCE_REQUIRED';END IF;
END $preflight$;
ALTER TABLE gasbola_private.ai_media_jobs ADD COLUMN access_origin text NOT NULL DEFAULT 'ADMIN_PILOT' CHECK(access_origin IN ('ADMIN_PILOT','CUSTOMER'));
ALTER TABLE gasbola_private.ai_media_policy ADD COLUMN customer_admission_enabled boolean NOT NULL DEFAULT false;
-- Preserve existing admin/jersey code, changing only the exact origin predicates.
DO $fence$
DECLARE f record; definition text; target regprocedure;
BEGIN
 FOR f IN SELECT * FROM (VALUES
($s$public.claim_ai_media_job(uuid,uuid,text)$s$,$o$IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_status(uuid)$s$,$o$IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;$n$),
($s$gasbola_private.ai_media_asset(uuid)$s$,$o$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_resume_scope(uuid)$s$,$o$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$n$),
($s$public.get_ai_media_worker_context(uuid,uuid,uuid)$s$,$o$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_history(text,uuid,integer)$s$,$o$WHERE actor_id=actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY$o$,$n$WHERE actor_id=actor AND access_origin='ADMIN_PILOT' AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY$n$),
($s$gasbola_private.ai_cancel_unclaimed(text,uuid)$s$,$o$IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,sess,m.task_id,m.club_id)$o$,$n$IF NOT FOUND OR m.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope(actor,sess,m.task_id,m.club_id)$n$),
($s$public.transition_ai_media_job(uuid,uuid,text,jsonb)$s$,$o$IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;$o$,$n$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;$n$),
(CASE WHEN to_regprocedure('gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb)') IS NULL THEN 'public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)' ELSE 'gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb)' END,$o$IF j.session_id<>p_session OR j.task_id<>p_task$o$,$n$IF j.access_origin<>'ADMIN_PILOT' OR j.session_id<>p_session OR j.task_id<>p_task$n$)
 ) AS p(signature,old_fragment,new_fragment) LOOP
  target:=to_regprocedure(f.signature);
  IF target IS NULL THEN RAISE EXCEPTION 'MEDIA_ORIGIN_BASELINE_MISSING: %',f.signature;END IF;
  definition:=pg_get_functiondef(target);
  IF (length(definition)-length(replace(definition,f.old_fragment,'')))<>length(f.old_fragment) THEN RAISE EXCEPTION 'MEDIA_ORIGIN_BASELINE_CHANGED: %',f.signature;END IF;
  EXECUTE replace(definition,f.old_fragment,f.new_fragment);
 END LOOP;
END $fence$;

CREATE FUNCTION gasbola_private.ai_customer_media_lock(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $lock$
BEGIN
 -- Caller holds global execution policy, then media policy; same ordering as canonical admin writes.
 PERFORM 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_price WHERE task_id=p_task AND units>0 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id JOIN public.profiles p ON p.user_id=u.id
 WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE OF s,u,p;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND m.user_id=p_actor AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.status='APPROVED' FOR SHARE OF c,m;
 IF NOT FOUND OR NOT gasbola_private.ai_customer_media_allowed(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
END $lock$;
CREATE FUNCTION public.customer_ai_media_reserve(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_media_revision bigint,p_estimate integer,p_credit_units integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $reserve$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE; d date; total bigint; media_total bigint; calls bigint;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR p_credit_units IS NULL OR p_credit_units<=0 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 IF g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true OR m.customer_admission_enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 PERFORM gasbola_private.ai_customer_media_lock(p_actor,p_session,p_task,p_club);
 d:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF j.access_origin<>'CUSTOMER' OR j.session_id<>p_session OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.media_revision IS DISTINCT FROM p_media_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'replayed',true);
 END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task FOR SHARE;
 IF NOT FOUND OR t.estimated_idr>least(g.estimated_idr_per_call,m.daily_budget_idr) OR t.mode IS DISTINCT FROM (CASE WHEN p_task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF g.revision IS DISTINCT FROM p_policy_revision OR m.revision IS DISTINCT FROM p_media_revision OR t.estimated_idr IS DISTINCT FROM p_estimate OR gasbola_private.ai_credit_quote_units(p_task) IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(x.estimated_idr),0),count(*) FILTER(WHERE x.actor_id=p_actor) INTO total,calls FROM (SELECT estimated_idr,actor_id FROM gasbola_private.ai_gateway_jobs WHERE budget_day=d UNION ALL SELECT estimated_idr,actor_id FROM gasbola_private.ai_media_jobs WHERE budget_day=d) x;
 SELECT coalesce(sum(estimated_idr),0) INTO media_total FROM gasbola_private.ai_media_jobs WHERE budget_day=d;
 IF total+t.estimated_idr>g.daily_budget_idr OR media_total+t.estimated_idr>m.daily_budget_idr OR calls>=g.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_media_jobs(actor_id,session_id,request_id,club_id,task_id,skill_version,input_digest,capability,mode,model_id,resolution,policy_revision,media_revision,estimated_idr,credit_units,budget_day,state,access_origin)
 VALUES(p_actor,p_session,p_request,p_club,p_task,s.version,p_digest,s.capability,t.mode,t.model_id,t.resolution,g.revision,m.revision,t.estimated_idr,p_credit_units,d,'RESERVED','CUSTOMER');
 -- Existing ledger trigger performs HOLD atomically. No duplicate ledger.
 RETURN jsonb_build_object('state','RESERVED','requestId',p_request,'replayed',false);
END $reserve$;
CREATE FUNCTION public.customer_ai_media_claim(p_actor uuid,p_session uuid,p_request uuid,p_digest text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $claim$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.access_origin<>'CUSTOMER' OR j.session_id IS DISTINCT FROM p_session OR j.input_digest IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM gasbola_private.ai_customer_media_lock(p_actor,p_session,j.task_id,j.club_id);
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true OR m.customer_admission_enabled IS DISTINCT FROM true OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>j.mode OR t.model_id<>j.model_id OR t.resolution<>j.resolution OR t.estimated_idr<>j.estimated_idr OR gasbola_private.ai_credit_quote_units(j.task_id) IS DISTINCT FROM j.credit_units OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=j.task_id AND s.version=j.skill_version AND s.capability=j.capability) THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 IF j.credit_units<=0 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='MEDIA' AND e.request_id=j.request_id AND e.kind='HOLD' AND e.units=j.credit_units) OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='MEDIA' AND e.request_id=j.request_id AND e.kind IN ('RELEASE','CAPTURE')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'clubId',j.club_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'inputDigest',j.input_digest,'mode',j.mode,'provider','AIPORT_MEDIA','model',j.model_id,'resolution',j.resolution);
END $claim$;
CREATE FUNCTION public.customer_ai_media_status(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $status$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;
 -- Own metadata remains recoverable after entitlement/role revocation. Never returns provider receipt or asset.
 RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'estimatedIdr',j.estimated_idr,'canImport',false,'assetReady',false,'reviewRequired',true,'actualBillingVerified',false);
END $status$;
CREATE FUNCTION public.customer_ai_media_history(p_actor uuid,p_session uuid,p_task text,p_club uuid,p_limit integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $history$
DECLARE jobs jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) OR p_task IS NULL OR p_task NOT IN ('identity.logo','media.video') OR p_club IS NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'state',j.state,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs
 FROM (SELECT * FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND task_id=p_task AND club_id=p_club AND access_origin='CUSTOMER' ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $history$;
CREATE FUNCTION public.customer_ai_media_cancel(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $cancel$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER' FOR UPDATE;
 IF NOT FOUND OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.state='RESERVED' THEN
  UPDATE gasbola_private.ai_media_jobs SET state='CANCELLED',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
  j.state:='CANCELLED';
 END IF;
 RETURN jsonb_build_object('requestId',p_request,'modality','MEDIA','state',j.state,'cancelled',j.state='CANCELLED','actualBillingVerified',false);
END $cancel$;
REVOKE ALL ON FUNCTION gasbola_private.ai_customer_media_lock(uuid,uuid,text,uuid),public.customer_ai_media_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.customer_ai_media_claim(uuid,uuid,uuid,text),public.customer_ai_media_status(uuid,uuid,uuid),public.customer_ai_media_history(uuid,uuid,text,uuid,integer),public.customer_ai_media_cancel(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_media_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.customer_ai_media_claim(uuid,uuid,uuid,text),public.customer_ai_media_status(uuid,uuid,uuid),public.customer_ai_media_history(uuid,uuid,text,uuid,integer),public.customer_ai_media_cancel(uuid,uuid,uuid) TO service_role;
COMMIT;
