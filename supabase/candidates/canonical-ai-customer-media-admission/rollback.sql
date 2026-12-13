BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.ai_media_jobs IN SHARE MODE;
DO $safe$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE access_origin='CUSTOMER') THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_HISTORY_REQUIRES_FORWARD_RECOVERY';END IF;
END $safe$;
DROP FUNCTION public.customer_ai_media_cancel(uuid,uuid,uuid);
DROP FUNCTION public.customer_ai_media_history(uuid,uuid,text,uuid,integer);
DROP FUNCTION public.customer_ai_media_status(uuid,uuid,uuid);
DROP FUNCTION public.customer_ai_media_claim(uuid,uuid,uuid,text);
DROP FUNCTION public.customer_ai_media_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer);
DROP FUNCTION gasbola_private.ai_customer_media_lock(uuid,uuid,text,uuid);
-- Preserve existing admin/jersey code, changing only the exact origin predicates.
DO $fence$
DECLARE f record; definition text; target regprocedure;
BEGIN
 FOR f IN SELECT * FROM (VALUES
($s$public.claim_ai_media_job(uuid,uuid,text)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_status(uuid)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;$o$,$n$IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;$n$),
($s$gasbola_private.ai_media_asset(uuid)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_resume_scope(uuid)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$n$),
($s$public.get_ai_media_worker_context(uuid,uuid,uuid)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope$o$,$n$IF NOT FOUND OR NOT gasbola_private.ai_media_scope$n$),
($s$gasbola_private.ai_media_history(text,uuid,integer)$s$,$o$WHERE actor_id=actor AND access_origin='ADMIN_PILOT' AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY$o$,$n$WHERE actor_id=actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY$n$),
($s$gasbola_private.ai_cancel_unclaimed(text,uuid)$s$,$o$IF NOT FOUND OR m.access_origin<>'ADMIN_PILOT' OR NOT gasbola_private.ai_media_scope(actor,sess,m.task_id,m.club_id)$o$,$n$IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,sess,m.task_id,m.club_id)$n$),
($s$public.transition_ai_media_job(uuid,uuid,text,jsonb)$s$,$o$IF NOT FOUND OR j.access_origin<>'ADMIN_PILOT' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;$o$,$n$IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;$n$),
(CASE WHEN to_regprocedure('gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb)') IS NULL THEN 'public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)' ELSE 'gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb)' END,$o$IF j.access_origin<>'ADMIN_PILOT' OR j.session_id<>p_session OR j.task_id<>p_task$o$,$n$IF j.session_id<>p_session OR j.task_id<>p_task$n$)
 ) AS p(signature,old_fragment,new_fragment) LOOP
  target:=to_regprocedure(f.signature);
  IF target IS NULL THEN RAISE EXCEPTION 'MEDIA_ORIGIN_BASELINE_MISSING: %',f.signature;END IF;
  definition:=pg_get_functiondef(target);
  IF (length(definition)-length(replace(definition,f.old_fragment,'')))<>length(f.old_fragment) THEN RAISE EXCEPTION 'MEDIA_ORIGIN_BASELINE_CHANGED: %',f.signature;END IF;
  EXECUTE replace(definition,f.old_fragment,f.new_fragment);
 END LOOP;
END $fence$;

ALTER TABLE gasbola_private.ai_media_policy DROP COLUMN customer_admission_enabled;
ALTER TABLE gasbola_private.ai_media_jobs DROP COLUMN access_origin;
COMMIT;
