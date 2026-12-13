BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.ai_media_jobs IN SHARE MODE;
DO $safe$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE access_origin='CUSTOMER' AND state NOT IN ('CANCELLED','RESERVED')) THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_RECOVERY_HISTORY_REQUIRES_FORWARD_RECOVERY';END IF;
END $safe$;
CREATE OR REPLACE FUNCTION public.customer_ai_media_status(p_actor uuid,p_session uuid,p_request uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $status$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request AND access_origin='CUSTOMER';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;
 -- Own metadata remains recoverable after entitlement/role revocation. Never returns provider receipt or asset.
 RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'estimatedIdr',j.estimated_idr,'canImport',false,'assetReady',false,'reviewRequired',true,'actualBillingVerified',false);
END $status$;
DROP FUNCTION public.customer_ai_media_asset(uuid,uuid,uuid);
DROP FUNCTION public.customer_ai_media_context(uuid,uuid,uuid);
DROP FUNCTION public.customer_ai_media_transition(uuid,uuid,text,jsonb);
DROP FUNCTION gasbola_private.ai_customer_media_asset_allowed(uuid,uuid,text,uuid);
COMMIT;
