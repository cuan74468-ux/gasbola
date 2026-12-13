BEGIN;
SET LOCAL lock_timeout='5s';
DO $access$
DECLARE sig text; d text; a text:=$tasks$('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan','identity.logo','media.video')$tasks$; b text:=$tasks$('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan','identity.logo','media.video','identity.photo')$tasks$;
BEGIN
 FOREACH sig IN ARRAY ARRAY['gasbola_private.ai_entitlement_admin_read(text,uuid)','gasbola_private.ai_entitlement_admin_save(uuid,uuid,text,bigint,boolean,text)','gasbola_private.ai_user_entitlement_read(text,uuid)'] LOOP
  d:=pg_get_functiondef(to_regprocedure(sig));
  IF d IS NULL OR length(d)-length(replace(d,a,''))<>length(a) THEN RAISE EXCEPTION 'PHOTO_ACCESS_BASELINE_CHANGED: %',sig;END IF;
  EXECUTE replace(d,a,b);
 END LOOP;
END $access$;
CREATE FUNCTION public.customer_ai_photo_ready(p_actor uuid,p_session uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $ready$
DECLARE q jsonb;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_media_policy WHERE singleton AND enabled AND customer_admission_enabled AND photo_admission_enabled) THEN RETURN false;END IF;
 BEGIN q:=public.customer_ai_photo_quote(p_actor,p_session); EXCEPTION WHEN insufficient_privilege THEN RETURN false;END;
 RETURN EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id=p_actor AND available>=(q->>'creditUnits')::integer);
END $ready$;
REVOKE ALL ON FUNCTION public.customer_ai_photo_ready(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.customer_ai_photo_ready(uuid,uuid) TO service_role;
COMMIT;
