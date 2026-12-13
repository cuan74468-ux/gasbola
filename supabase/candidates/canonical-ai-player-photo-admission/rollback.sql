BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.ai_media_jobs IN SHARE MODE;
DO $safe$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE photo_admission IS NOT NULL) THEN RAISE EXCEPTION 'PHOTO_ADMISSION_HISTORY_REQUIRES_FORWARD_RECOVERY';END IF;
END $safe$;
CREATE OR REPLACE FUNCTION public.customer_ai_media_history(p_actor uuid,p_session uuid,p_task text,p_club uuid,p_limit integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $history$
DECLARE jobs jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT gasbola_private.ai_customer_session(p_actor,p_session) OR p_task IS NULL OR p_task NOT IN ('identity.logo','media.video') OR p_club IS NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'state',j.state,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs
 FROM (SELECT * FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND task_id=p_task AND club_id=p_club AND access_origin='CUSTOMER' ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $history$;
CREATE OR REPLACE FUNCTION gasbola_private.ai_customer_media_asset_allowed(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $allowed$
 SELECT coalesce(gasbola_private.ai_customer_media_scope(p_actor,p_session,p_task,p_club)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE singleton AND enabled)
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE actor_id=p_actor AND task_id=p_task AND enabled),false)
$allowed$;
DROP FUNCTION public.customer_ai_photo_claim(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION public.customer_ai_photo_reserve(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION gasbola_private.ai_player_photo_validate(uuid,uuid,uuid,text,jsonb);
DROP FUNCTION gasbola_private.ai_player_photo_lock(uuid,uuid);
ALTER TABLE gasbola_private.ai_media_jobs DROP CONSTRAINT ai_media_photo_admission_check,DROP COLUMN photo_admission;
ALTER TABLE gasbola_private.ai_media_policy DROP COLUMN photo_admission_enabled;
COMMIT;
