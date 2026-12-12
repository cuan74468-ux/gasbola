-- Candidate only; no activation or production migration. Existing ledger and history retained.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN
 IF (SELECT prosrc FROM pg_proc WHERE oid=to_regprocedure('public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)')) IS DISTINCT FROM $expected$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE; d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; media_total bigint; calls bigint;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_media_scope(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF j.session_id<>p_session OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.media_revision IS DISTINCT FROM p_media_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'replayed',true);
 END IF;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task FOR SHARE;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN s.capability='VIDEO' THEN 'TEXT_VIDEO' WHEN p_task IN ('identity.photo','merchandise.photo') THEN 'EDIT_IMAGE' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF g.revision IS DISTINCT FROM p_policy_revision OR m.revision IS DISTINCT FROM p_media_revision OR t.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(x.estimated_idr),0),count(*) FILTER(WHERE x.actor_id=p_actor) INTO total,calls FROM (SELECT estimated_idr,actor_id FROM gasbola_private.ai_gateway_jobs WHERE budget_day=d UNION ALL SELECT estimated_idr,actor_id FROM gasbola_private.ai_media_jobs WHERE budget_day=d) x;
 SELECT coalesce(sum(estimated_idr),0) INTO media_total FROM gasbola_private.ai_media_jobs WHERE budget_day=d;
 IF total+t.estimated_idr>g.daily_budget_idr OR media_total+t.estimated_idr>m.daily_budget_idr OR calls>=g.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_media_jobs(actor_id,session_id,request_id,club_id,task_id,skill_version,input_digest,capability,mode,model_id,resolution,policy_revision,media_revision,estimated_idr,credit_units,budget_day,state)
 VALUES(p_actor,p_session,p_request,p_club,p_task,s.version,p_digest,s.capability,t.mode,t.model_id,t.resolution,g.revision,m.revision,t.estimated_idr,p_credit_units,d,'RESERVED');
 RETURN jsonb_build_object('state','RESERVED','requestId',p_request,'replayed',false);
END $expected$ THEN RAISE EXCEPTION 'JERSEY_BASELINE_CHANGED:public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)'; END IF;
 IF (SELECT prosrc FROM pg_proc WHERE oid=to_regprocedure('public.claim_ai_media_job(uuid,uuid,text)')) IS DISTINCT FROM $expected$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope(j.actor_id,j.session_id,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>j.mode OR t.model_id<>j.model_id OR t.resolution<>j.resolution OR t.estimated_idr<>j.estimated_idr THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'clubId',j.club_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'inputDigest',j.input_digest,'mode',j.mode,'provider','AIPORT_MEDIA','model',j.model_id,'resolution',j.resolution);
END $expected$ THEN RAISE EXCEPTION 'JERSEY_BASELINE_CHANGED:public.claim_ai_media_job(uuid,uuid,text)'; END IF;
 IF (SELECT prosrc FROM pg_proc WHERE oid=to_regprocedure('gasbola_private.ai_media_quote(text,uuid)')) IS DISTINCT FROM $expected$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; member_role text;
BEGIN
 IF p_task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR NOT gasbola_private.ai_media_scope(actor,sess,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN p_task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_MEDIA_QUOTE_V1','actor',actor,'sessionId',sess,'task',p_task,'clubId',p_club,'role',member_role,'policyRevision',g.revision,'mediaRevision',m.revision,'estimatedIdr',t.estimated_idr,'creditUnits',gasbola_private.ai_credit_quote_units(p_task),'model',t.model_id,'mode',t.mode,'resolution',t.resolution);
END $expected$ THEN RAISE EXCEPTION 'JERSEY_BASELINE_CHANGED:gasbola_private.ai_media_quote(text,uuid)'; END IF;
 IF (SELECT prosrc FROM pg_proc WHERE oid=to_regprocedure('gasbola_private.ai_gateway_control_save(uuid,bigint,jsonb)')) IS DISTINCT FROM $expected$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); g gasbola_private.ai_execution_policy%ROWTYPE; prior gasbola_private.ai_policy_audit%ROWTYPE; k text; ks text[]; cost integer; tokens integer; daily integer; calls integer; provider text; model text; task text; result jsonb; media_cfg gasbola_private.ai_media_policy%ROWTYPE; media_mode text; media_resolution text; credit_enabled boolean; promo_today bigint;
BEGIN
 IF p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_change) IS DISTINCT FROM 'object' OR octet_length(p_change::text)>2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO prior FROM gasbola_private.ai_policy_audit WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.expected_revision<>p_revision OR prior.change IS DISTINCT FROM p_change THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 IF g.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 IF p_change->>'kind'='MEDIA_DISABLE' AND p_change='{"kind":"MEDIA_DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_media_policy SET enabled=false,revision=revision+1 WHERE singleton;
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSIF p_change->>'kind'='DISABLE' AND p_change='{"kind":"DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSE
  IF g.enabled THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
  IF p_change->>'kind'='GLOBAL' THEN
   ks:=ARRAY['kind','provider','dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'provider') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   provider:=p_change->>'provider';daily:=(p_change->>'dailyBudgetIdr')::integer;cost:=(p_change->>'maxEstimatedIdr')::integer;calls:=(p_change->>'userDailyCalls')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF provider NOT IN ('GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','AIPORT_TEXT') OR daily NOT BETWEEN 1 AND 1000000 OR cost NOT BETWEEN 1 AND daily OR calls NOT BETWEEN 1 AND 20 OR tokens NOT BETWEEN 64 AND 2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_execution_policy SET provider_id=provider,daily_budget_idr=daily,estimated_idr_per_call=cost,user_daily_calls=calls,max_tokens=tokens,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind' IN ('CREDIT_PRICE','CREDIT_GRANT') THEN
   -- Global policy lock precedes credit policy/account locks, like reservation.
   SELECT enabled INTO credit_enabled FROM gasbola_private.ai_credit_policy WHERE singleton FOR UPDATE;
   IF credit_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF p_change->>'kind'='CREDIT_PRICE' THEN
    ks:=ARRAY['kind','task','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,6}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    task:=p_change->>'task';cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 100000 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=task AND (s.execution_state='TEXT_PILOT_CANDIDATE' OR s.task_id IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'))) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES(task,cost) ON CONFLICT(task_id) DO UPDATE SET units=excluded.units;
   ELSE
    -- Self-only, noncash pilot allocation; no recipient field or top-up endpoint.
    ks:=ARRAY['kind','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,4}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    SELECT coalesce(sum(units),0) INTO promo_today FROM gasbola_private.ai_credit_event WHERE actor_id=actor AND modality='PROMOTION' AND kind='GRANT' AND created_at>=date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    IF promo_today+cost>10000 THEN RAISE EXCEPTION 'AI_CREDIT_GRANT_LIMIT' USING ERRCODE='42501';END IF;
    PERFORM gasbola_private.ai_credit_post(actor,'PROMOTION',p_request,'GRANT',cost);
   END IF;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_GLOBAL' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF NOT(p_change ?& ARRAY['kind','dailyBudgetIdr']) OR p_change-ARRAY['kind','dailyBudgetIdr']<>'{}'::jsonb OR jsonb_typeof(p_change->'dailyBudgetIdr') IS DISTINCT FROM 'number' OR (p_change->>'dailyBudgetIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   daily:=(p_change->>'dailyBudgetIdr')::integer;
   IF daily NOT BETWEEN 1 AND g.daily_budget_idr THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_media_policy SET daily_budget_idr=daily,revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_TASK' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   ks:=ARRAY['kind','task','estimatedIdr'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'estimatedIdr') IS DISTINCT FROM 'number' OR (p_change->>'estimatedIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   task:=p_change->>'task';cost:=(p_change->>'estimatedIdr')::integer;
   IF task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR cost NOT BETWEEN 1 AND least(g.estimated_idr_per_call,media_cfg.daily_budget_idr) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   media_mode:=CASE WHEN task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END;
   model:=CASE WHEN task='media.video' THEN 'seedance-2.0-fast' ELSE 'gpt-image-2' END;
   media_resolution:=CASE WHEN task='media.video' THEN '720p' ELSE '1k' END;
   INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES(task,media_mode,model,media_resolution,cost) ON CONFLICT(task_id) DO UPDATE SET mode=excluded.mode,model_id=excluded.model_id,resolution=excluded.resolution,estimated_idr=excluded.estimated_idr;
   UPDATE gasbola_private.ai_media_policy SET revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='TASK' THEN
   ks:=ARRAY['kind','task','model','estimatedIdr','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'model') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['estimatedIdr','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   task:=p_change->>'task';model:=p_change->>'model';cost:=(p_change->>'estimatedIdr')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF g.provider_id IS NULL OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog WHERE task_id=task AND execution_state='TEXT_PILOT_CANDIDATE') OR model !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' OR model ~* '^(sk-|AIza|sb_|eyJ|aip_)' OR cost NOT BETWEEN 1 AND g.estimated_idr_per_call OR tokens NOT BETWEEN 64 AND g.max_tokens THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens) VALUES(task,g.provider_id,model,cost,tokens) ON CONFLICT(task_id) DO UPDATE SET provider_id=excluded.provider_id,model_id=excluded.model_id,estimated_idr=excluded.estimated_idr,max_tokens=excluded.max_tokens;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 END IF;
 result:=jsonb_build_object('revision',g.revision,'executionEnabled',false);
 INSERT INTO gasbola_private.ai_policy_audit(actor_id,request_id,expected_revision,change,result) VALUES(actor,p_request,p_revision,p_change,result);
 RETURN result;
END $expected$ THEN RAISE EXCEPTION 'JERSEY_BASELINE_CHANGED:gasbola_private.ai_gateway_control_save(uuid,bigint,jsonb)'; END IF;
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton AND NOT enabled FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_media_policy WHERE singleton AND NOT enabled) OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND NOT enabled) OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog WHERE task_id='identity.jersey' AND version='1.0.0') OR EXISTS(SELECT 1 FROM gasbola_private.ai_media_task_policy WHERE task_id='identity.jersey' AND (mode<>'TEXT_IMAGE' OR model_id<>'gpt-image-2' OR resolution<>'1k')) THEN RAISE EXCEPTION 'JERSEY_REQUIRES_DISABLED_BASELINE'; END IF;
END $guard$;
ALTER TABLE gasbola_private.ai_media_policy ADD COLUMN jersey_dispatch_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE gasbola_private.ai_media_jobs ADD COLUMN jersey_admission jsonb;
ALTER TABLE gasbola_private.ai_media_jobs ADD CONSTRAINT ai_media_jersey_admission_check CHECK ((task_id='identity.jersey' AND skill_version='2.0.0')=(jersey_admission IS NOT NULL) AND (jersey_admission IS NULL OR (jsonb_typeof(jersey_admission)='object' AND octet_length(jersey_admission::text)<=16000 AND mode='EDIT_IMAGE' AND model_id='gpt-image-2-img2img' AND resolution='1k' AND credit_units>0)));
UPDATE gasbola_private.ai_skill_catalog SET version='2.0.0' WHERE task_id='identity.jersey';
UPDATE gasbola_private.ai_media_task_policy SET mode='EDIT_IMAGE',model_id='gpt-image-2-img2img' WHERE task_id='identity.jersey';
UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET revision=revision+1 WHERE singleton;
CREATE FUNCTION gasbola_private.ai_media_reserve_v2(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_media_revision bigint,p_estimate integer,p_credit_units integer,p_admission jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_reserve$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE; d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; media_total bigint; calls bigint;
BEGIN
 IF (p_task='identity.jersey') IS DISTINCT FROM (p_admission IS NOT NULL) THEN RAISE EXCEPTION 'JERSEY_ADMISSION_REQUIRED' USING ERRCODE='42501';END IF;
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_media_scope(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF j.session_id<>p_session OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.media_revision IS DISTINCT FROM p_media_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units OR j.jersey_admission IS DISTINCT FROM p_admission THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'replayed',true);
 END IF;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task FOR SHARE;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN s.capability='VIDEO' THEN 'TEXT_VIDEO' WHEN p_task IN ('identity.photo','merchandise.photo','identity.jersey') THEN 'EDIT_IMAGE' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF g.revision IS DISTINCT FROM p_policy_revision OR m.revision IS DISTINCT FROM p_media_revision OR t.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(x.estimated_idr),0),count(*) FILTER(WHERE x.actor_id=p_actor) INTO total,calls FROM (SELECT estimated_idr,actor_id FROM gasbola_private.ai_gateway_jobs WHERE budget_day=d UNION ALL SELECT estimated_idr,actor_id FROM gasbola_private.ai_media_jobs WHERE budget_day=d) x;
 SELECT coalesce(sum(estimated_idr),0) INTO media_total FROM gasbola_private.ai_media_jobs WHERE budget_day=d;
 IF total+t.estimated_idr>g.daily_budget_idr OR media_total+t.estimated_idr>m.daily_budget_idr OR calls>=g.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_media_jobs(actor_id,session_id,request_id,club_id,task_id,skill_version,input_digest,capability,mode,model_id,resolution,policy_revision,media_revision,estimated_idr,credit_units,budget_day,state,jersey_admission)
 VALUES(p_actor,p_session,p_request,p_club,p_task,s.version,p_digest,s.capability,t.mode,t.model_id,t.resolution,g.revision,m.revision,t.estimated_idr,p_credit_units,d,'RESERVED',p_admission);
 RETURN jsonb_build_object('state','RESERVED','requestId',p_request,'replayed',false);
END $media_reserve$;
REVOKE ALL ON FUNCTION gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.reserve_ai_media_job(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_media_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $wrapper$
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_task='identity.jersey' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_REQUIRED' USING ERRCODE='42501'; END IF;
 RETURN gasbola_private.ai_media_reserve_v2(p_actor,p_session,p_request,p_task,p_club,p_digest,p_policy_revision,p_media_revision,p_estimate,p_credit_units,NULL);
END $wrapper$;
CREATE OR REPLACE FUNCTION public.claim_ai_media_job(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_claim$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope(j.actor_id,j.session_id,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 -- Provider transfer and durable claim remain independently fenced, including legacy Jersey jobs.
 IF j.task_id='identity.jersey' THEN RAISE EXCEPTION 'JERSEY_DISPATCH_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>j.mode OR t.model_id<>j.model_id OR t.resolution<>j.resolution OR t.estimated_idr<>j.estimated_idr THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'clubId',j.club_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'inputDigest',j.input_digest,'mode',j.mode,'provider','AIPORT_MEDIA','model',j.model_id,'resolution',j.resolution);
END $media_claim$;
CREATE OR REPLACE FUNCTION gasbola_private.ai_media_quote(p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_quote$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; member_role text;
BEGIN
 IF p_task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR NOT gasbola_private.ai_media_scope(actor,sess,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN p_task='media.video' THEN 'TEXT_VIDEO' WHEN p_task='identity.jersey' THEN 'EDIT_IMAGE' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_MEDIA_QUOTE_V1','actor',actor,'sessionId',sess,'task',p_task,'clubId',p_club,'role',member_role,'policyRevision',g.revision,'mediaRevision',m.revision,'estimatedIdr',t.estimated_idr,'creditUnits',gasbola_private.ai_credit_quote_units(p_task),'model',t.model_id,'mode',t.mode,'resolution',t.resolution)||CASE WHEN p_task='identity.jersey' THEN jsonb_build_object('version','2.0.0') ELSE '{}'::jsonb END;
END $media_quote$;
CREATE OR REPLACE FUNCTION gasbola_private.ai_gateway_control_save(p_request uuid,p_revision bigint,p_change jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); g gasbola_private.ai_execution_policy%ROWTYPE; prior gasbola_private.ai_policy_audit%ROWTYPE; k text; ks text[]; cost integer; tokens integer; daily integer; calls integer; provider text; model text; task text; result jsonb; media_cfg gasbola_private.ai_media_policy%ROWTYPE; media_mode text; media_resolution text; credit_enabled boolean; promo_today bigint;
BEGIN
 IF p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_change) IS DISTINCT FROM 'object' OR octet_length(p_change::text)>2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO prior FROM gasbola_private.ai_policy_audit WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.expected_revision<>p_revision OR prior.change IS DISTINCT FROM p_change THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 IF g.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 IF p_change->>'kind'='MEDIA_DISABLE' AND p_change='{"kind":"MEDIA_DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_media_policy SET enabled=false,revision=revision+1 WHERE singleton;
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSIF p_change->>'kind'='DISABLE' AND p_change='{"kind":"DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSE
  IF g.enabled THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
  IF p_change->>'kind'='GLOBAL' THEN
   ks:=ARRAY['kind','provider','dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'provider') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   provider:=p_change->>'provider';daily:=(p_change->>'dailyBudgetIdr')::integer;cost:=(p_change->>'maxEstimatedIdr')::integer;calls:=(p_change->>'userDailyCalls')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF provider NOT IN ('GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','AIPORT_TEXT') OR daily NOT BETWEEN 1 AND 1000000 OR cost NOT BETWEEN 1 AND daily OR calls NOT BETWEEN 1 AND 20 OR tokens NOT BETWEEN 64 AND 2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_execution_policy SET provider_id=provider,daily_budget_idr=daily,estimated_idr_per_call=cost,user_daily_calls=calls,max_tokens=tokens,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind' IN ('CREDIT_PRICE','CREDIT_GRANT') THEN
   -- Global policy lock precedes credit policy/account locks, like reservation.
   SELECT enabled INTO credit_enabled FROM gasbola_private.ai_credit_policy WHERE singleton FOR UPDATE;
   IF credit_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF p_change->>'kind'='CREDIT_PRICE' THEN
    ks:=ARRAY['kind','task','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,6}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    task:=p_change->>'task';cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 100000 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=task AND (s.execution_state='TEXT_PILOT_CANDIDATE' OR s.task_id IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'))) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES(task,cost) ON CONFLICT(task_id) DO UPDATE SET units=excluded.units;
   ELSE
    -- Self-only, noncash pilot allocation; no recipient field or top-up endpoint.
    ks:=ARRAY['kind','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,4}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    SELECT coalesce(sum(units),0) INTO promo_today FROM gasbola_private.ai_credit_event WHERE actor_id=actor AND modality='PROMOTION' AND kind='GRANT' AND created_at>=date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    IF promo_today+cost>10000 THEN RAISE EXCEPTION 'AI_CREDIT_GRANT_LIMIT' USING ERRCODE='42501';END IF;
    PERFORM gasbola_private.ai_credit_post(actor,'PROMOTION',p_request,'GRANT',cost);
   END IF;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_GLOBAL' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF NOT(p_change ?& ARRAY['kind','dailyBudgetIdr']) OR p_change-ARRAY['kind','dailyBudgetIdr']<>'{}'::jsonb OR jsonb_typeof(p_change->'dailyBudgetIdr') IS DISTINCT FROM 'number' OR (p_change->>'dailyBudgetIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   daily:=(p_change->>'dailyBudgetIdr')::integer;
   IF daily NOT BETWEEN 1 AND g.daily_budget_idr THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_media_policy SET daily_budget_idr=daily,revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_TASK' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   ks:=ARRAY['kind','task','estimatedIdr'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'estimatedIdr') IS DISTINCT FROM 'number' OR (p_change->>'estimatedIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   task:=p_change->>'task';cost:=(p_change->>'estimatedIdr')::integer;
   IF task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR cost NOT BETWEEN 1 AND least(g.estimated_idr_per_call,media_cfg.daily_budget_idr) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   media_mode:=CASE WHEN task='media.video' THEN 'TEXT_VIDEO' WHEN task='identity.jersey' THEN 'EDIT_IMAGE' ELSE 'TEXT_IMAGE' END;
   model:=CASE WHEN task='media.video' THEN 'seedance-2.0-fast' WHEN task='identity.jersey' THEN 'gpt-image-2-img2img' ELSE 'gpt-image-2' END;
   media_resolution:=CASE WHEN task='media.video' THEN '720p' ELSE '1k' END;
   INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES(task,media_mode,model,media_resolution,cost) ON CONFLICT(task_id) DO UPDATE SET mode=excluded.mode,model_id=excluded.model_id,resolution=excluded.resolution,estimated_idr=excluded.estimated_idr;
   UPDATE gasbola_private.ai_media_policy SET revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='TASK' THEN
   ks:=ARRAY['kind','task','model','estimatedIdr','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'model') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['estimatedIdr','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   task:=p_change->>'task';model:=p_change->>'model';cost:=(p_change->>'estimatedIdr')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF g.provider_id IS NULL OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog WHERE task_id=task AND execution_state='TEXT_PILOT_CANDIDATE') OR model !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' OR model ~* '^(sk-|AIza|sb_|eyJ|aip_)' OR cost NOT BETWEEN 1 AND g.estimated_idr_per_call OR tokens NOT BETWEEN 64 AND g.max_tokens THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens) VALUES(task,g.provider_id,model,cost,tokens) ON CONFLICT(task_id) DO UPDATE SET provider_id=excluded.provider_id,model_id=excluded.model_id,estimated_idr=excluded.estimated_idr,max_tokens=excluded.max_tokens;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 END IF;
 result:=jsonb_build_object('revision',g.revision,'executionEnabled',false);
 INSERT INTO gasbola_private.ai_policy_audit(actor_id,request_id,expected_revision,change,result) VALUES(actor,p_request,p_revision,p_change,result);
 RETURN result;
END $body$;
-- Service-only, invoked by a future trusted gateway after fresh server decoding and explicit confirmation.
-- No caller-supplied image bytes/URL. Credit hold and evidence insert are one transaction.
CREATE FUNCTION public.reserve_ai_jersey_job(p_actor uuid,p_session uuid,p_request uuid,p_club uuid,p_canonical text,p_consent jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $jersey$
DECLARE v jsonb; dig text; r jsonb; refs jsonb; b jsonb; roles text[]:='{}'; assets text[]:='{}'; hashes text[]:='{}'; p gasbola_private.creative_projects%ROWTYPE; k text; prior_role integer:=0; role_idx integer; res jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_session IS NULL OR p_request IS NULL OR p_club IS NULL OR p_canonical IS NULL OR octet_length(p_canonical)>12000 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 v:=p_canonical::jsonb;dig:=encode(sha256(convert_to(p_canonical,'UTF8')),'hex');
 IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR NOT(v ?& ARRAY['actor','clubId','sessionId','requestId','task','version','mode','model','resolution','aspect','brief','manifestDigest','references','policyRevision','mediaRevision','estimatedIdr','creditUnits']) OR v-ARRAY['actor','clubId','sessionId','requestId','task','version','mode','model','resolution','aspect','brief','manifestDigest','references','policyRevision','mediaRevision','estimatedIdr','creditUnits']<>'{}'::jsonb
 OR v->>'actor' IS DISTINCT FROM p_actor::text OR v->>'clubId' IS DISTINCT FROM p_club::text OR v->>'sessionId' IS DISTINCT FROM p_session::text OR v->>'requestId' IS DISTINCT FROM p_request::text OR v->>'task' IS DISTINCT FROM 'identity.jersey' OR v->>'version' IS DISTINCT FROM '2.0.0' OR v->>'mode' IS DISTINCT FROM 'EDIT_IMAGE' OR v->>'model' IS DISTINCT FROM 'gpt-image-2-img2img' OR v->>'resolution' IS DISTINCT FROM '1k' OR v->>'aspect' IS DISTINCT FROM '16:9' OR coalesce(v->>'manifestDigest','') !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 FOREACH k IN ARRAY ARRAY['policyRevision','mediaRevision','estimatedIdr','creditUnits'] LOOP
  IF jsonb_typeof(v->k) IS DISTINCT FROM 'number' OR coalesce(v->>k,'') !~ '^[0-9]{1,15}$' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 END LOOP;
 IF (v->>'estimatedIdr')::bigint NOT BETWEEN 1 AND 1000000 OR (v->>'creditUnits')::bigint NOT BETWEEN 1 AND 100000 THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 IF p_consent IS DISTINCT FROM jsonb_build_object('provider','AIPORT','termsVersion','AIPORT_REFERENCE_TRANSFER_V1','requestId',p_request,'manifestDigest',v->>'manifestDigest','inputDigest',dig,'confirmed',true) THEN RAISE EXCEPTION 'AI_CONFIRMATION_REQUIRED' USING ERRCODE='42501';END IF;
 b:=v->'brief';refs:=v->'references';
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR NOT(b ?& ARRAY['kitType','sport','colors','style','collar','sleeve']) OR b-ARRAY['kitType','sport','colors','style','collar','sleeve','concept','placement']<>'{}'::jsonb OR coalesce(b->>'kitType','') NOT IN ('HOME','AWAY','GOALKEEPER') OR coalesce(b->>'sport','') NOT IN ('FOOTBALL','FUTSAL','MINI_SOCCER') OR coalesce(b->>'style','') NOT IN ('MODERN','MINIMAL','CLASSIC','BOLD') OR coalesce(b->>'collar','') NOT IN ('CREW','V_NECK','POLO') OR coalesce(b->>'sleeve','') NOT IN ('SHORT','LONG') THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 FOR k IN SELECT jsonb_object_keys(b) LOOP
  IF jsonb_typeof(b->k) IS DISTINCT FROM 'string' OR char_length(btrim(b->>k)) NOT BETWEEN 1 AND (CASE k WHEN 'colors' THEN 160 WHEN 'concept' THEN 800 WHEN 'placement' THEN 300 ELSE 30 END) OR (b->>k) ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 END LOOP;
 IF jsonb_typeof(refs) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 IF jsonb_array_length(refs) NOT BETWEEN 1 AND 3 OR refs->0->>'role' IS DISTINCT FROM 'CLUB_CREST' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
 -- Lock live scope and policy before the same ledger's reserve. No actual provider call.
 PERFORM pg_advisory_xact_lock_shared(20261210,1801);
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 PERFORM 1 FROM auth.sessions z JOIN auth.users u ON u.id=z.user_id JOIN gasbola_private.platform_admins a ON a.user_id=u.id WHERE z.id=p_session AND u.id=p_actor AND a.active AND NOT coalesce(u.is_anonymous,false) AND (z.not_after IS NULL OR z.not_after>clock_timestamp()) FOR SHARE OF z,u,a;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.user_id=p_actor AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog WHERE task_id='identity.jersey' AND version='2.0.0') THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(refs) LOOP
  IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR NOT(r ?& ARRAY['role','projectId','revision','assetId','digest','bytes','mime','width','height','sanitizedDigest','sanitizedBytes']) OR r-ARRAY['role','projectId','revision','assetId','digest','bytes','mime','width','height','sanitizedDigest','sanitizedBytes']<>'{}'::jsonb OR coalesce(r->>'role','') NOT IN ('CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE') OR coalesce(r->>'projectId','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR coalesce(r->>'assetId','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR coalesce(r->>'digest','') !~ '^[a-f0-9]{64}$' OR coalesce(r->>'sanitizedDigest','') !~ '^[a-f0-9]{64}$' OR r->>'mime' IS DISTINCT FROM 'image/png' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
  FOREACH k IN ARRAY ARRAY['revision','bytes','width','height','sanitizedBytes'] LOOP
   IF jsonb_typeof(r->k) IS DISTINCT FROM 'number' OR coalesce(r->>k,'') !~ '^[0-9]{1,10}$' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
  END LOOP;
  IF (r->>'revision')::bigint NOT BETWEEN 1 AND 2147483646 OR (r->>'bytes')::bigint NOT BETWEEN 45 AND 524288 OR (r->>'sanitizedBytes')::bigint NOT BETWEEN 45 AND 2097152 OR (r->>'width')::bigint NOT BETWEEN 1 AND 1200 OR (r->>'height')::bigint NOT BETWEEN 1 AND 1200 THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
  role_idx:=array_position(ARRAY['CLUB_CREST','SPONSOR_LOGO','DESIGN_REFERENCE'],r->>'role');
  IF role_idx<=prior_role OR ((r->>'projectId')||'/'||(r->>'assetId'))=ANY(assets) OR (r->>'sanitizedDigest')=ANY(hashes) THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='22023';END IF;
  prior_role:=role_idx;assets:=array_append(assets,(r->>'projectId')||'/'||(r->>'assetId'));hashes:=array_append(hashes,r->>'sanitizedDigest');
  SELECT * INTO p FROM gasbola_private.creative_projects WHERE id=(r->>'projectId')::uuid AND actor_id=p_actor AND club_id=p_club FOR SHARE;
  IF NOT FOUND OR p.revision<>(r->>'revision')::integer OR p.document->'demo' IS DISTINCT FROM 'false'::jsonb OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p.document->'layers') l WHERE l->>'type'='image' AND l->>'id'='jersey-'||(r->>'role') AND l->>'name'='JERSEY_REF:'||(r->>'role') AND l->>'src'='asset:'||(r->>'assetId')) THEN RAISE EXCEPTION 'JERSEY_REFERENCE_STALE' USING ERRCODE='42501';END IF;
  PERFORM 1 FROM gasbola_private.creative_assets a JOIN storage.objects o ON o.bucket_id='gasbola-creative' AND o.name=a.project_id::text||'/'||a.id::text||'.png' WHERE a.project_id=p.id AND a.id=(r->>'assetId')::uuid AND NOT a.retired AND o.owner_id=p_actor::text AND o.metadata->>'mimetype'='image/png' AND o.metadata->>'size'=r->>'bytes' FOR SHARE OF a,o;
  IF NOT FOUND THEN RAISE EXCEPTION 'JERSEY_REFERENCE_STALE' USING ERRCODE='42501';END IF;
 END LOOP;
 res:=gasbola_private.ai_media_reserve_v2(p_actor,p_session,p_request,'identity.jersey',p_club,dig,(v->>'policyRevision')::bigint,(v->>'mediaRevision')::bigint,(v->>'estimatedIdr')::integer,(v->>'creditUnits')::integer,jsonb_build_object('canonical',v,'consent',p_consent));
 RETURN res||jsonb_build_object('consentRecorded',true,'providerTransferEnabled',false);
END $jersey$;
REVOKE ALL ON FUNCTION public.reserve_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb) TO service_role;
-- Dedicated claim: same durable job, no new reserve or second submission.
-- Offline dispatch policy remains false until approved real provider validation.
CREATE FUNCTION public.claim_ai_jersey_job(p_actor uuid,p_session uuid,p_request uuid,p_club uuid,p_canonical text,p_consent jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $jersey_claim$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE; g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; d text; v jsonb; replay jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_session IS NULL OR p_request IS NULL OR p_club IS NULL OR p_canonical IS NULL OR octet_length(p_canonical)>12000 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 d:=encode(sha256(convert_to(p_canonical,'UTF8')),'hex');v:=p_canonical::jsonb;
 PERFORM pg_advisory_xact_lock_shared(20261210,1801);
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.task_id<>'identity.jersey' OR j.skill_version<>'2.0.0' OR j.session_id<>p_session OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>d OR j.jersey_admission IS DISTINCT FROM jsonb_build_object('canonical',v,'consent',p_consent) OR NOT gasbola_private.ai_media_scope(p_actor,p_session,j.task_id,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 IF NOT m.jersey_dispatch_enabled OR NOT g.enabled OR NOT m.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'JERSEY_DISPATCH_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>'EDIT_IMAGE' OR t.model_id<>'gpt-image-2-img2img' OR t.resolution<>'1k' OR t.estimated_idr<>j.estimated_idr OR t.estimated_idr>g.estimated_idr_per_call THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_price WHERE task_id=j.task_id AND units=j.credit_units FOR SHARE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event WHERE actor_id=p_actor AND modality='MEDIA' AND request_id=p_request AND kind='HOLD' AND units=j.credit_units) OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event WHERE actor_id=p_actor AND modality='MEDIA' AND request_id=p_request AND kind IN ('CAPTURE','RELEASE')) THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 -- The existing reserve validates all live scope/revision/asset rows under locks.
 -- Existing row was locked above; this is a replay, never a new hold.
 replay:=public.reserve_ai_jersey_job(p_actor,p_session,p_request,p_club,p_canonical,p_consent);
 IF replay->>'state' IS DISTINCT FROM 'RESERVED' OR replay->>'replayed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'JERSEY_ADMISSION_INVALID' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',p_actor,'clubId',p_club,'requestId',p_request,'sessionId',p_session,'task',j.task_id,'version',j.skill_version,'inputDigest',d,'manifestDigest',v->>'manifestDigest','mode',j.mode,'provider','AIPORT_MEDIA','model',j.model_id,'resolution',j.resolution);
END $jersey_claim$;
REVOKE ALL ON FUNCTION public.claim_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.claim_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb) TO service_role;
COMMIT;
