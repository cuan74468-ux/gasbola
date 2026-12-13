-- Candidate: recovery after admission; no policy enable and no paid calls.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION gasbola_private.ai_customer_media_asset_allowed(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $allowed$
 SELECT coalesce(gasbola_private.ai_customer_media_scope(p_actor,p_session,p_task,p_club)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled),false)
$allowed$;
-- A verified receipt may be reconciled for the original actor despite entitlement revocation.
-- No output access is conferred; current entitlement and club scope are checked independently.
CREATE FUNCTION public.customer_ai_media_transition(p_actor uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_transition$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE; next_state text; receipt text; extension text; digest text; path text; mime text; n integer; sess uuid; lease uuid;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>2048 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.access_origin<>'CUSTOMER' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 -- A claimed job must retain the original HOLD until a verified terminal result.
 IF j.credit_units<=0 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event e WHERE e.actor_id=j.actor_id AND e.modality='MEDIA' AND e.request_id=j.request_id AND e.kind='HOLD' AND e.units=j.credit_units) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_action='RECEIPT' AND j.state='PENDING' AND p_data ? 'providerJobId' AND p_data-'providerJobId'='{}'::jsonb AND j.provider_job_id=p_data->>'providerJobId' THEN
  RETURN jsonb_build_object('state','PENDING','actualBillingVerified',false);
 ELSIF p_action='UNKNOWN' AND j.state='UNKNOWN' AND p_data='{}'::jsonb THEN
  RETURN jsonb_build_object('state','UNKNOWN','actualBillingVerified',false);
 ELSIF p_action='RECEIPT' AND p_data ? 'providerJobId' AND p_data-'providerJobId'='{}'::jsonb AND j.state='SUBMITTING' THEN
  receipt:=p_data->>'providerJobId';IF receipt IS NULL OR receipt !~ '^job_[A-Za-z0-9_-]{4,120}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='PENDING',provider_job_id=receipt,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='PENDING';
 ELSIF p_action='UNKNOWN' AND p_data='{}'::jsonb AND j.state='SUBMITTING' THEN
  UPDATE gasbola_private.ai_media_jobs SET state='UNKNOWN',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='UNKNOWN';
 ELSIF p_action='IMPORT_CLAIM' AND p_data ?& ARRAY['sessionId','lease'] AND p_data-ARRAY['sessionId','lease']='{}'::jsonb THEN
  sess:=(p_data->>'sessionId')::uuid;lease:=(p_data->>'lease')::uuid;
  IF sess IS NULL OR lease IS NULL OR NOT gasbola_private.ai_customer_session(j.actor_id,sess) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF j.state NOT IN ('PENDING','PROCESSING') AND NOT(j.state='IMPORTING' AND j.import_expires_at<=clock_timestamp()) THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='IMPORTING',import_lease=lease,import_session=sess,import_expires_at=clock_timestamp()+interval '5 minutes',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
  RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'requestId',j.request_id,'providerJobId',j.provider_job_id,'capability',j.capability,'lease',lease);
 ELSIF p_action='IMPORT_DEFER' AND j.state='IMPORTING' AND p_data ?& ARRAY['state','lease'] AND p_data-ARRAY['state','lease']='{}'::jsonb AND p_data->>'state' IN ('PENDING','PROCESSING','PROVIDER_FAILED') THEN
  IF j.import_lease IS DISTINCT FROM (p_data->>'lease')::uuid OR j.import_expires_at<=clock_timestamp() OR NOT gasbola_private.ai_customer_session(j.actor_id,j.import_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  next_state:=p_data->>'state';UPDATE gasbola_private.ai_media_jobs SET state=next_state,import_lease=null,import_session=null,import_expires_at=null,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 ELSIF p_action='IMPORT_COMMIT' AND j.state='IMPORTING' AND p_data ?& ARRAY['path','digest','mime','bytes','lease'] AND p_data-ARRAY['path','digest','mime','bytes','lease']='{}'::jsonb THEN
  IF j.import_lease IS DISTINCT FROM (p_data->>'lease')::uuid OR j.import_expires_at<=clock_timestamp() OR NOT gasbola_private.ai_customer_session(j.actor_id,j.import_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  digest:=p_data->>'digest';path:=p_data->>'path';mime:=p_data->>'mime';
  IF digest IS NULL OR digest !~ '^[a-f0-9]{64}$' OR jsonb_typeof(p_data->'bytes') IS DISTINCT FROM 'number' OR (p_data->>'bytes') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  n:=(p_data->>'bytes')::integer;extension:=CASE WHEN j.capability='IMAGE' AND mime='image/png' THEN 'png' WHEN j.capability='IMAGE' AND mime='image/jpeg' THEN 'jpg' WHEN j.capability='IMAGE' AND mime='image/webp' THEN 'webp' WHEN j.capability='VIDEO' AND mime='video/mp4' THEN 'mp4' END;
  IF extension IS NULL OR n NOT BETWEEN 12 AND 8388608 OR path IS DISTINCT FROM ('ai-private/'||p_actor::text||'/'||p_request::text||'/'||digest||'.'||extension) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='IMPORTED',import_lease=null,import_session=null,import_expires_at=null,storage_path=path,asset_digest=digest,asset_mime=mime,asset_bytes=n,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='IMPORTED';
 ELSE RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023';END IF;
 RETURN jsonb_build_object('state',next_state,'actualBillingVerified',false);
END $media_transition$;
CREATE OR REPLACE FUNCTION public.customer_ai_media_status(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $status$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;
 -- Own metadata remains recoverable after entitlement/role revocation. Never returns provider receipt or asset.
 RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'estimatedIdr',j.estimated_idr,'canImport',(j.state IN ('PENDING','PROCESSING') OR (j.state='IMPORTING' AND j.import_expires_at<=clock_timestamp())),'assetReady',(j.state='IMPORTED' AND gasbola_private.ai_customer_media_asset_allowed(p_actor,p_session,j.task_id,j.club_id)),'reviewRequired',true,'actualBillingVerified',false);
END $status$;
CREATE FUNCTION public.customer_ai_media_context(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $context$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER';
 IF NOT FOUND OR j.state NOT IN ('PENDING','PROCESSING','IMPORTING') OR j.provider_job_id IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('actor',j.actor_id,'requestId',j.request_id,'sessionId',p_session,'clubId',j.club_id,'task',j.task_id,'version',j.skill_version,'capability',j.capability,'inputDigest',j.input_digest,'mode',j.mode,'model',j.model_id,'resolution',j.resolution);
END $context$;
CREATE FUNCTION public.customer_ai_media_asset(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $asset$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER' AND state='IMPORTED';
 IF NOT FOUND OR NOT gasbola_private.ai_customer_media_asset_allowed(p_actor,p_session,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('actor',j.actor_id,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'path',j.storage_path,'digest',j.asset_digest,'mime',j.asset_mime,'bytes',j.asset_bytes);
END $asset$;
REVOKE ALL ON FUNCTION gasbola_private.ai_customer_media_asset_allowed(uuid,uuid,text,uuid),public.customer_ai_media_transition(uuid,uuid,text,jsonb),public.customer_ai_media_context(uuid,uuid,uuid),public.customer_ai_media_asset(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_media_transition(uuid,uuid,text,jsonb),public.customer_ai_media_context(uuid,uuid,uuid),public.customer_ai_media_asset(uuid,uuid,uuid) TO service_role;
COMMIT;
