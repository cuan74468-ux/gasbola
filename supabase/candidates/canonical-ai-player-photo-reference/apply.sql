BEGIN;
SET LOCAL lock_timeout='5s';
-- Only a verified self session and canonical private personal asset can be inspected.
CREATE FUNCTION public.customer_ai_photo_reference(p_actor uuid,p_session uuid,p_project uuid,p_revision integer,p_asset uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $reference$
DECLARE p gasbola_private.creative_projects%ROWTYPE; n integer; k text;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session)
 OR EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=p_actor AND a.active)
 OR p_project IS NULL OR p_asset IS NULL OR p_revision IS NULL OR p_revision<1 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.creative_projects WHERE id=p_project AND actor_id=p_actor AND club_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p.revision<>p_revision THEN RAISE EXCEPTION 'PHOTO_REFERENCE_STALE' USING ERRCODE='40001';END IF;
 IF p.document->'demo' IS DISTINCT FROM 'false'::jsonb OR jsonb_typeof(p.document->'layers') IS DISTINCT FROM 'array'
 OR (SELECT count(*) FROM jsonb_array_elements(p.document->'layers') l WHERE l->>'id'='player-photo-reference' AND l->>'name'='PHOTO_REF:SELF' AND l->>'type'='image' AND l->>'src'='asset:'||p_asset::text)<>1 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 k:=p_project::text||'/'||p_asset::text||'.png';
 SELECT CASE WHEN o.metadata->>'size' ~ '^[0-9]{1,7}$' THEN (o.metadata->>'size')::integer END INTO n
 FROM gasbola_private.creative_assets a JOIN storage.objects o ON o.bucket_id='gasbola-creative' AND o.name=k JOIN storage.buckets b ON b.id=o.bucket_id
 WHERE a.project_id=p_project AND a.id=p_asset AND NOT a.retired AND o.owner_id=p_actor::text AND o.metadata->>'mimetype'='image/png' AND b.public=false;
 IF NOT FOUND OR n IS NULL OR n NOT BETWEEN 45 AND 524288 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLAYER_PHOTO_REFERENCE_AUTHORITY_V1','actor',p_actor,'sessionId',p_session,'projectId',p_project,'revision',p_revision,'assetId',p_asset,'path',k,'bytes',n);
END $reference$;
CREATE FUNCTION public.customer_ai_photo_quote(p_actor uuid,p_session uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $quote$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; units integer;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session)
 OR EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=p_actor AND a.active)
 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id='identity.photo' AND enabled)
 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_policy WHERE singleton AND enabled) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 IF g.enabled IS DISTINCT FROM true OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR m.enabled IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id='identity.photo';
 IF NOT FOUND OR s.scope<>'SELF' OR s.capability<>'IMAGE' OR s.version<>'1.0.0' THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id='identity.photo';
 IF NOT FOUND OR t.mode<>'EDIT_IMAGE' OR t.model_id<>'gpt-image-2-img2img' OR t.resolution<>'1k' OR t.estimated_idr>least(g.estimated_idr_per_call,m.daily_budget_idr) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 units:=gasbola_private.ai_credit_quote_units('identity.photo');
 IF units IS NULL OR units<=0 THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('contract','GASBOLA_PLAYER_PHOTO_POLICY_V1','actor',p_actor,'sessionId',p_session,'task','identity.photo','version',s.version,'mode',t.mode,'model',t.model_id,'resolution',t.resolution,'policyRevision',g.revision,'mediaRevision',m.revision,'estimatedIdr',t.estimated_idr,'creditUnits',units,'dispatchEnabled',false);
END $quote$;
REVOKE ALL ON FUNCTION public.customer_ai_photo_reference(uuid,uuid,uuid,integer,uuid),public.customer_ai_photo_quote(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_photo_reference(uuid,uuid,uuid,integer,uuid),public.customer_ai_photo_quote(uuid,uuid) TO service_role;
COMMIT;
