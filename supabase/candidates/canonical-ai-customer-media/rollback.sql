BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION public.customer_ai_media_quote(uuid,uuid,text,uuid);
DROP FUNCTION gasbola_private.ai_customer_media_allowed(uuid,uuid,text,uuid);
DROP FUNCTION gasbola_private.ai_customer_media_scope(uuid,uuid,text,uuid);
COMMIT;
