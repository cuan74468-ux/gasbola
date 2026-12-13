BEGIN;
SET LOCAL lock_timeout='5s';
DROP FUNCTION public.customer_ai_photo_quote(uuid,uuid);
DROP FUNCTION public.customer_ai_photo_reference(uuid,uuid,uuid,integer,uuid);
COMMIT;
