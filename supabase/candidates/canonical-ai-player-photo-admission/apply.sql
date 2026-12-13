BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE gasbola_private.ai_media_policy ADD COLUMN photo_admission_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE gasbola_private.ai_media_jobs ADD COLUMN photo_admission jsonb;
ALTER TABLE gasbola_private.ai_media_jobs ADD CONSTRAINT ai_media_photo_admission_check CHECK ((access_origin='CUSTOMER' AND task_id='identity.photo')=(photo_admission IS NOT NULL) AND (photo_admission IS NULL OR (club_id IS NULL AND mode='EDIT_IMAGE' AND model_id='gpt-image-2-img2img' AND resolution='1k' AND credit_units>0 AND jsonb_typeof(photo_admission)='object' AND octet_length(photo_admission::text)<=16000)));
CREATE FUNCTION gasbola_private.ai_player_photo_lock(p_actor uuid,p_session uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $lock$
BEGIN
 -- Caller holds global execution policy, then media policy; same ordering as canonical admin writes.
 PERFORM 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id='identity.photo' AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM gasbola_private.ai_credit_price WHERE task_id='identity.photo' AND units>0 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id JOIN public.profiles p ON p.user_id=u.id
 WHERE s.id=p_session AND s.user_id=p_actor AND NOT coalesce(u.is_anonymous,false) AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE OF s,u,p;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.platform_admins x WHERE x.user_id=p_actor AND x.active) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
END $lock$;
CREATE FUNCTION gasbola_private.ai_player_photo_validate(p_actor uuid,p_session uuid,p_request uuid,p_canonical text,p_consent jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $validate$
DECLARE v jsonb; r jsonb; b jsonb; a jsonb; p uuid; x uuid; rev integer; dig text;
BEGIN
 IF p_canonical IS NULL OR octet_length(p_canonical)>12000 OR p_request IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 v:=p_canonical::jsonb;dig:=encode(sha256(convert_to(p_canonical,'UTF8')),'hex');
 IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR NOT(v ?& ARRAY['actor','sessionId','requestId','task','version','promptVersion','aspect','brief','promptDigest','manifestDigest','reference','mode','model','resolution','policyRevision','mediaRevision','estimatedIdr','creditUnits'])
 OR v-ARRAY['actor','sessionId','requestId','task','version','promptVersion','aspect','brief','promptDigest','manifestDigest','reference','mode','model','resolution','policyRevision','mediaRevision','estimatedIdr','creditUnits']<>'{}'::jsonb
 OR v->>'actor' IS DISTINCT FROM p_actor::text OR v->>'sessionId' IS DISTINCT FROM p_session::text OR v->>'requestId' IS DISTINCT FROM p_request::text
 OR v->>'task' IS DISTINCT FROM 'identity.photo' OR v->>'version' IS DISTINCT FROM '1.0.0' OR v->>'promptVersion' IS DISTINCT FROM 'PHOTO_SELF_PORTRAIT_V1' OR v->>'aspect' IS DISTINCT FROM '1:1'
 OR v->>'mode' IS DISTINCT FROM 'EDIT_IMAGE' OR v->>'model' IS DISTINCT FROM 'gpt-image-2-img2img' OR v->>'resolution' IS DISTINCT FROM '1k'
 OR coalesce(v->>'promptDigest','') !~ '^[a-f0-9]{64}$' OR coalesce(v->>'manifestDigest','') !~ '^[a-f0-9]{64}$'
 OR coalesce(v->>'policyRevision','') !~ '^[0-9]{1,18}$' OR coalesce(v->>'mediaRevision','') !~ '^[0-9]{1,18}$'
 OR coalesce(v->>'estimatedIdr','') !~ '^[1-9][0-9]{0,6}$' OR (v->>'estimatedIdr')::integer>1000000
 OR coalesce(v->>'creditUnits','') !~ '^[1-9][0-9]{0,5}$' OR (v->>'creditUnits')::integer>100000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_consent IS DISTINCT FROM jsonb_build_object('provider','AIPORT','termsVersion','AIPORT_SELF_PHOTO_TRANSFER_V1','requestId',p_request,'manifestDigest',v->>'manifestDigest','inputDigest',dig,'confirmed',true,'selfConsent',true) THEN RAISE EXCEPTION 'AI_CONFIRMATION_REQUIRED' USING ERRCODE='42501';END IF;
 b:=v->'brief';r:=v->'reference';
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR NOT(b ?& ARRAY['style','background','lighting']) OR b-ARRAY['style','background','lighting']<>'{}'::jsonb
 OR coalesce(b->>'style','') NOT IN ('SPORTS_STUDIO','TEAM_MEDIA_DAY','CLEAN_EDITORIAL') OR coalesce(b->>'background','') NOT IN ('NEUTRAL_LIGHT','NEUTRAL_DARK','SOFT_STADIUM') OR coalesce(b->>'lighting','') NOT IN ('SOFT_STUDIO','NATURAL','SPORTS_EDITORIAL') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR NOT(r ?& ARRAY['role','projectId','revision','assetId','mime','bytes','digest','width','height','sanitizedDigest','sanitizedBytes'])
 OR r-ARRAY['role','projectId','revision','assetId','mime','bytes','digest','width','height','sanitizedDigest','sanitizedBytes']<>'{}'::jsonb
 OR r->>'role' IS DISTINCT FROM 'SELF_PORTRAIT' OR r->>'mime' IS DISTINCT FROM 'image/png'
 OR coalesce(r->>'digest','') !~ '^[a-f0-9]{64}$' OR coalesce(r->>'sanitizedDigest','') !~ '^[a-f0-9]{64}$'
 OR coalesce(r->>'revision','') !~ '^[1-9][0-9]{0,9}$' OR coalesce(r->>'bytes','') !~ '^[0-9]{1,6}$' OR coalesce(r->>'sanitizedBytes','') !~ '^[0-9]{1,7}$'
 OR coalesce(r->>'width','') !~ '^[0-9]{1,4}$' OR coalesce(r->>'height','') !~ '^[0-9]{1,4}$'
 OR (r->>'width')::integer NOT BETWEEN 320 AND 1200 OR (r->>'height')::integer NOT BETWEEN 320 AND 1200 OR (r->>'bytes')::integer NOT BETWEEN 45 AND 524288 OR (r->>'sanitizedBytes')::integer NOT BETWEEN 45 AND 2097152 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 p:=(r->>'projectId')::uuid;x:=(r->>'assetId')::uuid;rev:=(r->>'revision')::integer;
 -- Lock project before asset/storage, then recheck exact live reference. No provider transfer here.
 PERFORM 1 FROM gasbola_private.creative_projects WHERE id=p AND actor_id=p_actor AND club_id IS NULL AND revision=rev FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PHOTO_REFERENCE_STALE' USING ERRCODE='40001';END IF;
 PERFORM 1 FROM gasbola_private.creative_assets WHERE project_id=p AND id=x AND NOT retired FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PHOTO_REFERENCE_STALE' USING ERRCODE='40001';END IF;
 PERFORM 1 FROM storage.objects WHERE bucket_id='gasbola-creative' AND name=p::text||'/'||x::text||'.png' AND owner_id=p_actor::text FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PHOTO_REFERENCE_STALE' USING ERRCODE='40001';END IF;
 a:=public.customer_ai_photo_reference(p_actor,p_session,p,rev,x);
 IF a->>'bytes' IS DISTINCT FROM r->>'bytes' THEN RAISE EXCEPTION 'PHOTO_REFERENCE_STALE' USING ERRCODE='40001';END IF;
 RETURN v;
END $validate$;
CREATE FUNCTION public.customer_ai_photo_reserve(p_actor uuid,p_session uuid,p_request uuid,p_canonical text,p_consent jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $reserve$
DECLARE v jsonb; p_task text:='identity.photo';p_club uuid:=NULL;p_digest text:=encode(sha256(convert_to(p_canonical,'UTF8')),'hex');p_policy_revision bigint;p_media_revision bigint;p_estimate integer;p_credit_units integer;g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE; d date; total bigint; media_total bigint; calls bigint;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 IF g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true OR m.customer_admission_enabled IS DISTINCT FROM true OR m.photo_admission_enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 PERFORM gasbola_private.ai_player_photo_lock(p_actor,p_session);
 v:=gasbola_private.ai_player_photo_validate(p_actor,p_session,p_request,p_canonical,p_consent);
 p_policy_revision:=(v->>'policyRevision')::bigint;p_media_revision:=(v->>'mediaRevision')::bigint;p_estimate:=(v->>'estimatedIdr')::integer;p_credit_units:=(v->>'creditUnits')::integer;
 d:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF j.access_origin<>'CUSTOMER' OR j.session_id<>p_session OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.media_revision IS DISTINCT FROM p_media_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units OR j.photo_admission IS DISTINCT FROM jsonb_build_object('canonical',v,'consent',p_consent) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'replayed',true);
 END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task FOR SHARE;
 IF NOT FOUND OR t.estimated_idr>least(g.estimated_idr_per_call,m.daily_budget_idr) OR t.mode IS DISTINCT FROM 'EDIT_IMAGE' OR t.model_id IS DISTINCT FROM 'gpt-image-2-img2img' OR t.resolution IS DISTINCT FROM '1k' OR s.scope IS DISTINCT FROM 'SELF' OR s.version IS DISTINCT FROM '1.0.0' THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF g.revision IS DISTINCT FROM p_policy_revision OR m.revision IS DISTINCT FROM p_media_revision OR t.estimated_idr IS DISTINCT FROM p_estimate OR gasbola_private.ai_credit_quote_units(p_task) IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(x.estimated_idr),0),count(*) FILTER(WHERE x.actor_id=p_actor) INTO total,calls FROM (SELECT estimated_idr,actor_id FROM gasbola_private.ai_gateway_jobs WHERE budget_day=d UNION ALL SELECT estimated_idr,actor_id FROM gasbola_private.ai_media_jobs WHERE budget_day=d) x;
 SELECT coalesce(sum(estimated_idr),0) INTO media_total FROM gasbola_private.ai_media_jobs WHERE budget_day=d;
 IF total+t.estimated_idr>g.daily_budget_idr OR media_total+t.estimated_idr>m.daily_budget_idr OR calls>=g.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_media_jobs(actor_id,session_id,request_id,club_id,task_id,skill_version,input_digest,capability,mode,model_id,resolution,policy_revision,media_revision,estimated_idr,credit_units,budget_day,state,access_origin,photo_admission)
 VALUES(p_actor,p_session,p_request,p_club,p_task,s.version,p_digest,s.capability,t.mode,t.model_id,t.resolution,g.revision,m.revision,t.estimated_idr,p_credit_units,d,'RESERVED','CUSTOMER',jsonb_build_object('canonical',v,'consent',p_consent));
 -- Existing ledger trigger performs HOLD atomically. No duplicate ledger.
 RETURN jsonb_build_object('state','RESERVED','requestId',p_request,'replayed',false);
END $reserve$;
CREATE FUNCTION public.customer_ai_photo_claim(p_actor uuid,p_session uuid,p_request uuid,p_canonical text,p_consent jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $claim$
DECLARE v jsonb;p_digest text:=encode(sha256(convert_to(p_canonical,'UTF8')),'hex');g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.access_origin<>'CUSTOMER' OR j.task_id<>'identity.photo' OR j.club_id IS NOT NULL OR j.session_id IS DISTINCT FROM p_session OR j.input_digest IS DISTINCT FROM p_digest OR j.photo_admission IS DISTINCT FROM jsonb_build_object('canonical',p_canonical::jsonb,'consent',p_consent) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM gasbola_private.ai_player_photo_lock(p_actor,p_session);
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 v:=gasbola_private.ai_player_photo_validate(p_actor,p_session,p_request,p_canonical,p_consent);
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true OR m.customer_admission_enabled IS DISTINCT FROM true OR m.photo_admission_enabled IS DISTINCT FROM true OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>j.mode OR t.model_id<>j.model_id OR t.resolution<>j.resolution OR t.estimated_idr<>j.estimated_idr OR gasbola_private.ai_credit_quote_units(j.task_id) IS DISTINCT FROM j.credit_units OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=j.task_id AND s.version=j.skill_version AND s.capability=j.capability) THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 IF j.credit_units<=0 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='MEDIA' AND e.request_id=j.request_id AND e.kind='HOLD' AND e.units=j.credit_units) OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='MEDIA' AND e.request_id=j.request_id AND e.kind IN ('RELEASE','CAPTURE')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'clubId',j.club_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'inputDigest',j.input_digest,'mode',j.mode,'provider','AIPORT_MEDIA','manifestDigest',v->>'manifestDigest','sessionId',p_session,'model',j.model_id,'resolution',j.resolution);
END $claim$;
CREATE OR REPLACE FUNCTION public.customer_ai_media_history(p_actor uuid,p_session uuid,p_task text,p_club uuid,p_limit integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $history$
DECLARE jobs jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) OR p_task IS NULL OR p_task NOT IN ('identity.logo','media.video','identity.photo') OR (p_task='identity.photo') IS DISTINCT FROM (p_club IS NULL) OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'state',j.state,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs
 FROM (SELECT * FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club AND access_origin='CUSTOMER' ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $history$;
CREATE OR REPLACE FUNCTION gasbola_private.ai_customer_media_asset_allowed(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $allowed$
 SELECT coalesce((gasbola_private.ai_customer_media_scope(p_actor,p_session,p_task,p_club) OR (p_task='identity.photo' AND p_club IS NULL AND gasbola_private.ai_customer_session(p_actor,p_session) AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=p_actor AND a.active)))
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled),false)
$allowed$;
REVOKE ALL ON FUNCTION gasbola_private.ai_player_photo_lock(uuid,uuid),gasbola_private.ai_player_photo_validate(uuid,uuid,uuid,text,jsonb),public.customer_ai_photo_reserve(uuid,uuid,uuid,text,jsonb),public.customer_ai_photo_claim(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_photo_reserve(uuid,uuid,uuid,text,jsonb),public.customer_ai_photo_claim(uuid,uuid,uuid,text,jsonb) TO service_role;
COMMIT;
