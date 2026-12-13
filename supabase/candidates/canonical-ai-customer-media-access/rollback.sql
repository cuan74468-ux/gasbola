BEGIN;
SET LOCAL lock_timeout='5s';
DO $safe$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_entitlement_admin_audit WHERE task_id IN ('identity.logo','media.video')) THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_ENTITLEMENT_HISTORY_REQUIRES_FORWARD_RECOVERY';END IF;
END $safe$;
DROP FUNCTION public.customer_ai_media_ready(uuid,uuid,text,uuid);
DO $access$
DECLARE sig text; d text; a text:=$tasks$('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan','identity.logo','media.video')$tasks$; b text:=$tasks$('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan')$tasks$;
BEGIN
 FOREACH sig IN ARRAY ARRAY['gasbola_private.ai_entitlement_admin_read(text,uuid)','gasbola_private.ai_entitlement_admin_save(uuid,uuid,text,bigint,boolean,text)'] LOOP
  d:=pg_get_functiondef(to_regprocedure(sig));
  IF d IS NULL OR length(d)-length(replace(d,a,''))<>length(a) THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_ADMIN_BASELINE_CHANGED: %',sig;END IF;
  EXECUTE replace(d,a,b);
 END LOOP;
END $access$;

COMMIT;
