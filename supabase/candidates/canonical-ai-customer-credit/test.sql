-- Isolated, rollback-only test. The CI runner loads fixture.sql immediately after BEGIN.
BEGIN;
-- INSERT_CREDIT_FIXTURE
SET LOCAL ROLE service_role;
DO $off$
BEGIN
 BEGIN
  PERFORM public.grant_ai_customer_credit_admin('19600000-0000-4000-8000-000000000001',
   '29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002',
   gen_random_uuid(),10,'uji kredit','{"available":0,"held":0,"spent":0}');
  RAISE EXCEPTION 'CREDIT_DEFAULT_ON';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'AI_EXECUTION_DISABLED' THEN RAISE; END IF; END;
END $off$;
RESET ROLE;
DO $acl$
BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_customer_credit_audit)
 OR has_table_privilege('authenticated','gasbola_private.ai_customer_credit_audit','SELECT')
 OR has_table_privilege('service_role','gasbola_private.ai_customer_credit_policy','UPDATE')
 OR has_function_privilege('authenticated','public.grant_ai_customer_credit_admin(uuid,uuid,uuid,uuid,integer,text,jsonb)','EXECUTE')
 OR has_function_privilege('anon','public.get_ai_customer_credit_admin(uuid,uuid)','EXECUTE')
 THEN RAISE EXCEPTION 'CREDIT_ADMIN_ACL'; END IF;
END $acl$;
UPDATE gasbola_private.ai_customer_credit_policy SET enabled=true;
SET LOCAL ROLE service_role;
DO $guard$
DECLARE
 a uuid:='19600000-0000-4000-8000-000000000001'; s uuid:='29600000-0000-4000-8000-000000000001';
 t uuid:='19600000-0000-4000-8000-000000000002'; r uuid:='69600000-0000-4000-8000-000000000001';
 b jsonb:='{"available":0,"held":0,"spent":0}'; q jsonb; v uuid; n integer;
BEGIN
 FOREACH v IN ARRAY ARRAY[a,'19600000-0000-4000-8000-000000000003'::uuid,
   '19600000-0000-4000-8000-000000000004'::uuid,gen_random_uuid()] LOOP
  BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,v,r,10,'uji kredit',b);
   RAISE EXCEPTION 'UNSAFE_TARGET'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
 FOREACH v IN ARRAY ARRAY['29600000-0000-4000-8000-000000000002'::uuid,'29600000-0000-4000-8000-000000000006'::uuid] LOOP
  BEGIN PERFORM public.grant_ai_customer_credit_admin(a,v,t,r,10,'uji kredit',b);
   RAISE EXCEPTION 'BAD_SESSION'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
 BEGIN PERFORM public.grant_ai_customer_credit_admin(t,'29600000-0000-4000-8000-000000000002',
   '19600000-0000-4000-8000-000000000005',r,10,'uji kredit',b);
  RAISE EXCEPTION 'NON_ADMIN'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 FOREACH n IN ARRAY ARRAY[0,-1,1001,NULL] LOOP
  BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,t,r,n,'uji kredit',b);
   RAISE EXCEPTION 'BAD_UNITS'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,t,r,10,'   ',b);
  RAISE EXCEPTION 'EMPTY_REASON'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 q:=public.grant_ai_customer_credit_admin(a,s,t,r,10,'uji kredit',b);
 IF q->>'available' IS DISTINCT FROM '10' OR q->>'paymentsEnabled' IS DISTINCT FROM 'false'
 OR q IS DISTINCT FROM public.grant_ai_customer_credit_admin(a,s,t,r,10,'uji kredit',b)
 THEN RAISE EXCEPTION 'CREDIT_REPLAY'; END IF;
 BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,t,r,10,'alasan lain',b);
  RAISE EXCEPTION 'REASON_CHANGED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,'19600000-0000-4000-8000-000000000005',r,10,'uji kredit',b);
  RAISE EXCEPTION 'TARGET_CHANGED'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.grant_ai_customer_credit_admin(a,s,t,gen_random_uuid(),10,'uji kredit',b);
  RAISE EXCEPTION 'STALE_BALANCE'; EXCEPTION WHEN serialization_failure THEN NULL; END;
END $guard$;
RESET ROLE;
SELECT gasbola_private.ai_credit_post('19600000-0000-4000-8000-000000000002','TEXT','59600000-0000-4000-8000-000000000001','HOLD',6);
SET LOCAL ROLE service_role;
SELECT public.grant_ai_customer_credit_admin('19600000-0000-4000-8000-000000000001',
 '29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002',
 '69600000-0000-4000-8000-000000000002',20,'alokasi kedua','{"available":4,"held":6,"spent":0}');
RESET ROLE;
SELECT gasbola_private.ai_credit_post('19600000-0000-4000-8000-000000000002','TEXT','59600000-0000-4000-8000-000000000001','RELEASE',6);
UPDATE gasbola_private.ai_customer_credit_policy SET enabled=false;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $deny$ BEGIN
 BEGIN PERFORM public.get_ai_customer_credit_admin('19600000-0000-4000-8000-000000000005',null);
  RAISE EXCEPTION 'CUSTOMER_AUDIT_READ'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $deny$;
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $read$ DECLARE q jsonb; BEGIN
 q:=public.get_ai_customer_credit_admin('19600000-0000-4000-8000-000000000002','69600000-0000-4000-8000-000000000001');
 IF q->>'enabled' IS DISTINCT FROM 'false' OR q#>>'{receipt,available}' IS DISTINCT FROM '10'
 OR q->'balance' IS DISTINCT FROM '{"available":30,"held":0,"spent":0}'::jsonb
 OR jsonb_array_length(q->'history') IS DISTINCT FROM 2
 THEN RAISE EXCEPTION 'CREDIT_RECOVERY'; END IF;
 IF public.get_ai_customer_credit_admin('19600000-0000-4000-8000-000000000005',
  '69600000-0000-4000-8000-000000000001')->'receipt' IS DISTINCT FROM 'null'::jsonb
 THEN RAISE EXCEPTION 'CROSS_ACCOUNT_RECEIPT'; END IF;
END $read$;
RESET ROLE;
DO $integrity$
BEGIN
 IF (SELECT count(*) FROM gasbola_private.ai_customer_credit_audit)<>2
 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE kind='GRANT')<>2
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_execution_policy WHERE enabled)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_policy WHERE enabled)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_user_access_policy WHERE enabled)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_gateway_jobs)
 THEN RAISE EXCEPTION 'CREDIT_INTEGRITY'; END IF;
END $integrity$;
-- Exercise real text-job triggers with the newly allocated units and a real entitlement change.
-- All policy changes below are inside this test's rollback.
RESET ROLE;
UPDATE gasbola_private.ai_user_access_policy SET enabled=true;
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.playerBio',10);
UPDATE gasbola_private.integration_provider_policy SET model_id='deepseek-v4-flash',daily_calls=10,
 daily_budget_idr=1000,revision=1 WHERE provider_id='AIPORT_TEXT';
INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens)
 VALUES('identity.playerBio','AIPORT_TEXT','deepseek-v4-flash',50,256);
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=1000,
 estimated_idr_per_call=50,user_daily_calls=10,revision=3 WHERE singleton;
SET LOCAL ROLE service_role;
DO $pre$ BEGIN
 BEGIN
  PERFORM public.customer_ai_text_quote('19600000-0000-4000-8000-000000000002',
   '29600000-0000-4000-8000-000000000002','identity.playerBio',null);
  RAISE EXCEPTION 'GRANT_IMPLIED_ENTITLEMENT';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $pre$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT public.save_ai_customer_entitlement_admin(gen_random_uuid(),'19600000-0000-4000-8000-000000000002',
 'identity.playerBio',0,true,'izin pengujian');
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT public.customer_ai_text_reserve('19600000-0000-4000-8000-000000000002',
 '29600000-0000-4000-8000-000000000002','89600000-0000-4000-8000-000000000001',
 'identity.playerBio',null,repeat('a',64),3,1,50,10);
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT public.save_ai_customer_entitlement_admin(gen_random_uuid(),'19600000-0000-4000-8000-000000000002',
 'identity.playerBio',1,false,'cabut pengujian');
RESET ROLE;
SET LOCAL ROLE service_role;
DO $cancel$
DECLARE t uuid:='19600000-0000-4000-8000-000000000002'; r uuid:='89600000-0000-4000-8000-000000000001';
BEGIN
 BEGIN PERFORM public.claim_ai_gateway_job(t,r,repeat('a',64));
  RAISE EXCEPTION 'CLAIM_AFTER_REVOKE'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF public.customer_ai_text_cancel(t,'29600000-0000-4000-8000-000000000002',r)->>'cancelled' IS DISTINCT FROM 'true'
 THEN RAISE EXCEPTION 'CANCEL_AFTER_REVOKE'; END IF;
END $cancel$;
RESET ROLE;
DO $balance$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account
 WHERE actor_id='19600000-0000-4000-8000-000000000002' AND available=30 AND held=0 AND spent=0)
 OR (SELECT count(*) FROM gasbola_private.ai_credit_event
  WHERE request_id='89600000-0000-4000-8000-000000000001' AND kind='RELEASE')<>1
 THEN RAISE EXCEPTION 'CREDIT_NOT_RETURNED'; END IF;
END $balance$;
SELECT 'CANONICAL_AI_CUSTOMER_CREDIT_REVOKE_RELEASE_PASS' result;
UPDATE gasbola_private.ai_customer_credit_policy SET enabled=true;
SELECT gasbola_private.ai_credit_post('19600000-0000-4000-8000-000000000002','PROMOTION',gen_random_uuid(),'GRANT',9970);
SET LOCAL ROLE service_role;
DO $limit$ BEGIN
 BEGIN
  PERFORM public.grant_ai_customer_credit_admin('19600000-0000-4000-8000-000000000001',
   '29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002',gen_random_uuid(),
   1,'batas harian','{"available":10000,"held":0,"spent":0}');
  RAISE EXCEPTION 'DAILY_LIMIT';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'AI_CREDIT_GRANT_LIMIT' THEN RAISE; END IF; END;
END $limit$;
SELECT 'CANONICAL_AI_CUSTOMER_CREDIT_PASS' result;
ROLLBACK;
