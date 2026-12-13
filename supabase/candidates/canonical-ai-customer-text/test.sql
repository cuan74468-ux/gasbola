-- Rollback-only test in CI, no provider or payment.
BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19600000-0000-4000-8000-000000000001','authenticated','authenticated','ent-owner@example.invalid',false),
('19600000-0000-4000-8000-000000000002','authenticated','authenticated','ent-member@example.invalid',false),
('19600000-0000-4000-8000-000000000003','authenticated','authenticated','ent-anon@example.invalid',true);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000003','19600000-0000-4000-8000-000000000003',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000004','19600000-0000-4000-8000-000000000002',now()-interval '1 hour');
INSERT INTO public.profiles(user_id,display_name) VALUES
('19600000-0000-4000-8000-000000000001','Ent Owner'),('19600000-0000-4000-8000-000000000002','Ent Member');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39600000-0000-4000-8000-000000000001','Ent Club','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
('49600000-0000-4000-8000-000000000001','39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49600000-0000-4000-8000-000000000002','39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002','MATCH_ADMIN','APPROVED');
SELECT gasbola_private.ai_credit_post('19600000-0000-4000-8000-000000000001','PROMOTION','79600000-0000-4000-8000-000000000001','GRANT',50);
SELECT gasbola_private.ai_credit_post('19600000-0000-4000-8000-000000000002','PROMOTION','79600000-0000-4000-8000-000000000002','GRANT',7);
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.playerBio',10);
-- Existing policies and entitlement are off. Customer RPC is service-only.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $priv$ BEGIN
 BEGIN PERFORM public.customer_ai_text_quote('19600000-0000-4000-8000-000000000001','29600000-0000-4000-8000-000000000001','identity.playerBio',null);RAISE EXCEPTION 'DIRECT_CUSTOMER_RPC';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $priv$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $off$ BEGIN
 BEGIN PERFORM public.customer_ai_text_quote('19600000-0000-4000-8000-000000000001','29600000-0000-4000-8000-000000000001','identity.playerBio',null);RAISE EXCEPTION 'CUSTOMER_DEFAULT_OFF';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $off$;
RESET ROLE;
UPDATE gasbola_private.ai_user_access_policy SET enabled=true;
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_user_entitlement VALUES('19600000-0000-4000-8000-000000000001','identity.playerBio',true);
UPDATE gasbola_private.integration_provider_policy SET model_id='deepseek-v4-flash',daily_calls=10,daily_budget_idr=1000,revision=1 WHERE provider_id='AIPORT_TEXT';
INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens) VALUES('identity.playerBio','AIPORT_TEXT','deepseek-v4-flash',50,256);
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=1000,estimated_idr_per_call=50,user_daily_calls=10,revision=3 WHERE singleton;
SET LOCAL ROLE service_role;
DO $test$ DECLARE a uuid:='19600000-0000-4000-8000-000000000001';s uuid:='29600000-0000-4000-8000-000000000001';r uuid:='69600000-0000-4000-8000-000000000001';q jsonb; BEGIN
 q:=public.customer_ai_text_quote(a,s,'identity.playerBio',null);
 IF q->>'creditUnits'<>'10' OR q->>'actor'<>a::text THEN RAISE EXCEPTION 'CUSTOMER_QUOTE';END IF;
 BEGIN PERFORM public.customer_ai_text_quote(a,'29600000-0000-4000-8000-000000000002','identity.playerBio',null);RAISE EXCEPTION 'CUSTOMER_WRONG_SESSION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_text_reserve(a,s,r,'identity.playerBio',null,repeat('a',64),3,1,50,0);RAISE EXCEPTION 'CUSTOMER_FREE_RUN';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_text_reserve(a,s,r,'identity.playerBio',null,repeat('a',64),3,1,50,10)->>'status'<>'RESERVED' THEN RAISE EXCEPTION 'CUSTOMER_RESERVE';END IF;
 IF public.customer_ai_text_reserve(a,s,r,'identity.playerBio',null,repeat('a',64),3,1,50,10)->>'replayed'<>'true' THEN RAISE EXCEPTION 'CUSTOMER_REPLAY';END IF;
 BEGIN PERFORM public.customer_ai_text_reserve(a,s,gen_random_uuid(),'identity.playerBio',null,repeat('b',64),3,1,50,10);RAISE EXCEPTION 'CUSTOMER_DUPLICATE';EXCEPTION WHEN unique_violation THEN NULL;END;
 IF public.customer_ai_text_status('19600000-0000-4000-8000-000000000002','29600000-0000-4000-8000-000000000002',r)->>'status'<>'NOT_FOUND' THEN RAISE EXCEPTION 'CUSTOMER_CROSS_ACTOR';END IF;
END $test$;
RESET ROLE;
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19600000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $revoked$ DECLARE a uuid:='19600000-0000-4000-8000-000000000001';s uuid:='29600000-0000-4000-8000-000000000001';r uuid:='69600000-0000-4000-8000-000000000001'; BEGIN
 BEGIN PERFORM public.claim_ai_gateway_job(a,r,repeat('a',64));RAISE EXCEPTION 'CUSTOMER_REVOKED_CLAIM';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_text_status(a,s,r)->>'status'<>'RESERVED' OR jsonb_array_length(public.customer_ai_text_history(a,s,'identity.playerBio',null,20)->'jobs')<>1 THEN RAISE EXCEPTION 'CUSTOMER_RECOVERY';END IF;
 IF public.customer_ai_text_cancel(a,s,r)->>'cancelled'<>'true' THEN RAISE EXCEPTION 'CUSTOMER_CANCEL';END IF;
END $revoked$;
RESET ROLE;
UPDATE gasbola_private.ai_user_entitlement SET enabled=true WHERE actor_id='19600000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $success$ DECLARE a uuid:='19600000-0000-4000-8000-000000000001';s uuid:='29600000-0000-4000-8000-000000000001';r uuid:='69600000-0000-4000-8000-000000000002'; BEGIN
 PERFORM public.customer_ai_text_reserve(a,s,r,'identity.playerBio',null,repeat('b',64),3,1,50,10);
 IF public.claim_ai_gateway_job(a,r,repeat('b',64))->>'admitted'<>'true' THEN RAISE EXCEPTION 'CUSTOMER_CLAIM';END IF;
 PERFORM public.settle_ai_gateway_job(a,r,'SUCCEEDED','{"task":"identity.playerBio","version":"1.0.0","kind":"DRAFT_JSON","reviewRequired":true,"sections":{"headline":"Pemain","bio":"Draf"}}');
 IF public.customer_ai_text_status(a,s,r)->>'status'<>'SUCCEEDED' THEN RAISE EXCEPTION 'CUSTOMER_SETTLE';END IF;
END $success$;
RESET ROLE;
DO $ledger$ BEGIN
 IF (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19600000-0000-4000-8000-000000000001')<>40 OR (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19600000-0000-4000-8000-000000000001')<>0 OR (SELECT spent FROM gasbola_private.ai_credit_account WHERE actor_id='19600000-0000-4000-8000-000000000001')<>10 THEN RAISE EXCEPTION 'CUSTOMER_CREDIT';END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.platform_admins WHERE user_id='19600000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'CUSTOMER_ADMIN_ELEVATION';END IF;
END $ledger$;
SELECT 'CANONICAL_AI_CUSTOMER_TEXT_LEDGER_PASS' result;
ROLLBACK;
