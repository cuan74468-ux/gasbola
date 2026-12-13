BEGIN;
SET LOCAL lock_timeout='5s';
-- Refuse to discard explicitly granted entitlements; preserve data rather than silently rolling back.
DO $check$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement) OR EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE enabled) THEN RAISE EXCEPTION 'AI_ENTITLEMENT_ROLLBACK_REQUIRES_REVIEW'; END IF;
END $check$;
DROP FUNCTION public.get_my_ai_service_entitlement(text,uuid);
DROP FUNCTION gasbola_private.ai_user_entitlement_read(text,uuid);
DROP TABLE gasbola_private.ai_user_entitlement;
DROP TABLE gasbola_private.ai_user_access_policy;
COMMIT;
