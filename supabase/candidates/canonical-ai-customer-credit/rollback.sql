BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.ai_customer_credit_policy,gasbola_private.ai_customer_credit_audit IN ACCESS EXCLUSIVE MODE;
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_customer_credit_policy WHERE enabled)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_customer_credit_audit)
 THEN RAISE EXCEPTION 'AI_CUSTOMER_CREDIT_RETAIN'; END IF;
END $guard$;
DROP FUNCTION public.grant_ai_customer_credit_admin(uuid,uuid,uuid,uuid,integer,text,jsonb);
DROP FUNCTION public.get_ai_customer_credit_admin(uuid,uuid);
DROP FUNCTION gasbola_private.ai_customer_credit_read(uuid,uuid);
DROP TABLE gasbola_private.ai_customer_credit_audit,gasbola_private.ai_customer_credit_policy;
COMMIT;
