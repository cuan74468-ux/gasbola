-- Isolated only: no provider requests or charges.
BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19800000-0000-4000-8000-000000000001','authenticated','authenticated','ai-admin@example.invalid',false),
('19800000-0000-4000-8000-000000000002','authenticated','authenticated','ai-member@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29800000-0000-4000-8000-000000000001','19800000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29800000-0000-4000-8000-000000000002','19800000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19800000-0000-4000-8000-000000000001',true);
INSERT INTO public.profiles(user_id,display_name) VALUES('19800000-0000-4000-8000-000000000001','AI admin') ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.reserve_ai_gateway_job('69800000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('a',64),3,1,50,20);RAISE EXCEPTION 'DISABLED_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
DO $$ DECLARE q jsonb; req uuid:='69800000-0000-4000-8000-000000000090'; change jsonb:='{"kind":"GLOBAL","provider":"AIPORT_TEXT","dailyBudgetIdr":100,"maxEstimatedIdr":50,"userDailyCalls":2,"maxTokens":512}'; BEGIN
 q:=public.save_ai_gateway_control(req,0,change);
 IF q->>'revision'<>'1' OR public.save_ai_gateway_control(req,0,change) IS DISTINCT FROM q THEN RAISE EXCEPTION 'CONTROL_REPLAY';END IF;
 q:=public.save_ai_gateway_control(gen_random_uuid(),1,'{"kind":"TASK","task":"identity.playerBio","model":"deepseek-v4-flash","estimatedIdr":50,"maxTokens":256}');
 IF q->>'revision'<>'2' OR public.get_ai_gateway_control()->'policy'->>'enabled'<>'false' THEN RAISE EXCEPTION 'TASK_ROUTE';END IF;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),2,'{"kind":"TASK","task":"identity.playerBio","model":"aip_live_TEST_NOT_A_KEY","estimatedIdr":1,"maxTokens":64}');RAISE EXCEPTION 'AIPORT_SECRET_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),2,'{"kind":"ENABLE"}');RAISE EXCEPTION 'ENABLE_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),2,'{"kind":"TASK","task":"identity.photo","model":"fake","estimatedIdr":1,"maxTokens":64}');RAISE EXCEPTION 'MEDIA_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
END $$;
SAVEPOINT media_draft;
DO $media_control_test$ DECLARE d jsonb; r jsonb; req uuid:=gen_random_uuid(); BEGIN
 r:=public.save_ai_gateway_control(req,2,'{"kind":"MEDIA_GLOBAL","dailyBudgetIdr":100}');
 IF r->>'revision'<>'3' OR public.save_ai_gateway_control(req,2,'{"kind":"MEDIA_GLOBAL","dailyBudgetIdr":100}') IS DISTINCT FROM r THEN RAISE EXCEPTION 'MEDIA_DRAFT_REPLAY';END IF;
 r:=public.save_ai_gateway_control(gen_random_uuid(),3,'{"kind":"MEDIA_TASK","task":"identity.logo","estimatedIdr":50}');
 d:=public.get_ai_media_control();
 IF r->>'revision'<>'4' OR d->>'mediaEnabled'<>'false' OR d->>'globalEnabled'<>'false' OR d->>'mediaBudgetIdr'<>'100' OR jsonb_array_length(d->'routes')<>7 OR d->'usage'->>'mediaCalls'<>'0' THEN RAISE EXCEPTION 'MEDIA_DRAFT_CONTROL';END IF;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),4,'{"kind":"MEDIA_TASK","task":"identity.photo","estimatedIdr":1}');RAISE EXCEPTION 'REFERENCE_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),4,'{"kind":"MEDIA_TASK","task":"identity.logo","estimatedIdr":51}');RAISE EXCEPTION 'MEDIA_ESTIMATE_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),4,'{"kind":"MEDIA_ENABLE"}');RAISE EXCEPTION 'MEDIA_ENABLE_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 IF public.save_ai_gateway_control(gen_random_uuid(),4,'{"kind":"MEDIA_DISABLE"}')->>'revision'<>'5' THEN RAISE EXCEPTION 'MEDIA_DISABLE';END IF;
END $media_control_test$;
ROLLBACK TO SAVEPOINT media_draft;
RELEASE SAVEPOINT media_draft;
SAVEPOINT credit_admin;
DO $credit_admin$ DECLARE r jsonb; d jsonb; req uuid:=gen_random_uuid(); BEGIN
 r:=public.save_ai_gateway_control(req,2,'{"kind":"CREDIT_PRICE","task":"identity.playerBio","units":20}');
 IF r->>'revision'<>'3' OR public.save_ai_gateway_control(req,2,'{"kind":"CREDIT_PRICE","task":"identity.playerBio","units":20}') IS DISTINCT FROM r THEN RAISE EXCEPTION 'CREDIT_PRICE_REPLAY';END IF;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),3,'{"kind":"CREDIT_PRICE","task":"identity.photo","units":20}');RAISE EXCEPTION 'CREDIT_BLOCKED_PRICE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),3,'{"kind":"CREDIT_GRANT","units":1001}');RAISE EXCEPTION 'CREDIT_GRANT_LIMIT';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),3,'{"kind":"CREDIT_GRANT","units":20,"recipient":"19800000-0000-4000-8000-000000000002"}');RAISE EXCEPTION 'CREDIT_OTHER_GRANT';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 req:=gen_random_uuid();
 r:=public.save_ai_gateway_control(req,3,'{"kind":"CREDIT_GRANT","units":80}');
 IF r->>'revision'<>'4' OR public.save_ai_gateway_control(req,3,'{"kind":"CREDIT_GRANT","units":80}') IS DISTINCT FROM r THEN RAISE EXCEPTION 'CREDIT_GRANT_REPLAY';END IF;
 d:=public.get_my_ai_promo_credit();
 IF d->>'available'<>'80' OR d->>'enabled'<>'false' OR d->>'globalEnabled'<>'false' OR d->>'revision'<>'4' OR jsonb_array_length(d->'events')<>1 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(d->'prices') p WHERE p->>'task'='identity.playerBio' AND p->>'units'='20') THEN RAISE EXCEPTION 'CREDIT_ADMIN_READ';END IF;
 BEGIN PERFORM public.save_ai_gateway_control(gen_random_uuid(),4,'{"kind":"CREDIT_ENABLE"}');RAISE EXCEPTION 'CREDIT_ENABLE_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
END $credit_admin$;
ROLLBACK TO SAVEPOINT credit_admin;
RELEASE SAVEPOINT credit_admin;
RESET ROLE;
UPDATE gasbola_private.integration_provider_policy SET model_id='deepseek-v4-flash',daily_calls=2,daily_budget_idr=100,revision=1 WHERE provider_id='AIPORT_TEXT';
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=100,estimated_idr_per_call=50,user_daily_calls=2,revision=3 WHERE singleton;
-- Isolated promotional credit fixtures; no live grants or payments.
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.playerBio',20),('identity.photo',40);
SAVEPOINT credit_empty;
SET LOCAL ROLE authenticated;
DO $credit_empty$ BEGIN
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('a',64),3,1,50,20);RAISE EXCEPTION 'CREDIT_BYPASS';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'AI_CREDIT_INSUFFICIENT' THEN RAISE;END IF;END;
END $credit_empty$;
RESET ROLE;
ROLLBACK TO SAVEPOINT credit_empty;
RELEASE SAVEPOINT credit_empty;
SELECT gasbola_private.ai_credit_post('19800000-0000-4000-8000-000000000001','PROMOTION','79800000-0000-4000-8000-000000000001','GRANT',80);
SELECT gasbola_private.ai_credit_post('19800000-0000-4000-8000-000000000001','PROMOTION','79800000-0000-4000-8000-000000000001','GRANT',80);
SET LOCAL ROLE authenticated;
DO $$ DECLARE q jsonb; BEGIN
 IF public.quote_ai_gateway_job('identity.playerBio',null)->>'creditUnits'<>'20' OR public.quote_ai_gateway_job('identity.playerBio',null)->>'estimatedIdr'<>'50' OR public.quote_ai_gateway_job('identity.playerBio',null)->>'model'<>'deepseek-v4-flash' THEN RAISE EXCEPTION 'QUOTE';END IF;
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('a',64),0,1,50,20);RAISE EXCEPTION 'STALE_QUOTE';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('a',64),3,1,50,19);RAISE EXCEPTION 'CREDIT_QUOTE_BYPASS';EXCEPTION WHEN serialization_failure THEN NULL;END;
 q:=public.reserve_ai_gateway_job('69800000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('a',64),3,1,50,20);
 IF q->>'status'<>'RESERVED' OR q->>'estimatedIdr'<>'50' THEN RAISE EXCEPTION 'RESERVE';END IF;
 IF public.reserve_ai_gateway_job('69800000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('a',64),3,1,50,20)->>'replayed'<>'true' THEN RAISE EXCEPTION 'REPLAY';END IF;
 BEGIN PERFORM public.reserve_ai_gateway_job('69800000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('b',64),3,1,50,20);RAISE EXCEPTION 'DIGEST_REUSE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000001',repeat('a',64));RAISE EXCEPTION 'CLIENT_CLAIM';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.photo',null,repeat('a',64),3,1,50,20);RAISE EXCEPTION 'IMAGE_ENABLED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM public.reserve_ai_gateway_job('69800000-0000-4000-8000-000000000002','identity.playerBio',null,repeat('b',64),3,1,50,20);
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('c',64),3,1,50,20);RAISE EXCEPTION 'BUDGET_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000002","session_id":"29800000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('a',64),3,1,50,20);RAISE EXCEPTION 'MEMBER_PILOT_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$ DECLARE q jsonb; BEGIN
 q:=public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000001',repeat('a',64));
 IF q->>'admitted'<>'true' OR q->>'provider'<>'AIPORT_TEXT' OR q->>'model'<>'deepseek-v4-flash' OR q->>'maxTokens'<>'256' THEN RAISE EXCEPTION 'CLAIM';END IF;
 IF public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000001',repeat('a',64))->>'admitted'<>'false' THEN RAISE EXCEPTION 'DOUBLE_DISPATCH';END IF;
 PERFORM public.settle_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000001','UNKNOWN',null);
 IF public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000001',repeat('a',64))->>'admitted'<>'false' THEN RAISE EXCEPTION 'UNKNOWN_RETRY';END IF;
 q:=public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000002',repeat('b',64));
 IF q->>'admitted'<>'true' THEN RAISE EXCEPTION 'SECOND_CLAIM';END IF;
 PERFORM public.settle_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000002','SUCCEEDED','{"task":"identity.playerBio","version":"1.0.0","kind":"DRAFT_JSON","reviewRequired":true,"sections":{"headline":"Pemain","bio":"Draft"}}');
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $history_test$ DECLARE h jsonb; BEGIN
 IF public.get_ai_gateway_job('69800000-0000-4000-8000-000000000002')->>'status'<>'SUCCEEDED' THEN RAISE EXCEPTION 'RECOVERY_READ';END IF;
 h:=public.list_my_ai_gateway_jobs('identity.playerBio',null,20);
 IF jsonb_array_length(h->'jobs')<>2 OR h->>'actualBillingVerified'<>'false' OR h->'jobs'->0 ? 'output' OR h->'jobs'->0 ? 'actorId' THEN RAISE EXCEPTION 'HISTORY_CONTRACT';END IF;
 IF jsonb_array_length(public.list_my_ai_gateway_jobs('identity.playerBio',null,1)->'jobs')<>1 THEN RAISE EXCEPTION 'HISTORY_LIMIT';END IF;
 BEGIN PERFORM public.list_my_ai_gateway_jobs('identity.playerBio',null,21);RAISE EXCEPTION 'HISTORY_LIMIT_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $history_test$;
RESET ROLE;
DO $$ BEGIN IF (SELECT count(*) FROM gasbola_private.ai_skill_catalog)<>32 OR (SELECT sum(estimated_idr) FROM gasbola_private.ai_gateway_jobs)<>100 OR has_function_privilege('anon','public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer,integer)','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.ai_gateway_jobs','SELECT') OR has_table_privilege('service_role','gasbola_private.ai_gateway_jobs','UPDATE') THEN RAISE EXCEPTION 'AI_ACL_OR_BUDGET';END IF;END $$;

-- Media uses synthetic worker receipts only, never AIport or Storage.
UPDATE gasbola_private.ai_execution_policy SET daily_budget_idr=200,user_daily_calls=4 WHERE singleton;
INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES('identity.photo','EDIT_IMAGE','gpt-image-2-img2img','1k',50);
SET LOCAL ROLE service_role;
DO $media_off$ BEGIN
 BEGIN PERFORM public.reserve_ai_media_job('19800000-0000-4000-8000-000000000001','29800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000003','identity.photo',null,repeat('d',64),3,0,50,40);RAISE EXCEPTION 'MEDIA_OFF_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $media_off$;
RESET ROLE;
UPDATE gasbola_private.ai_media_policy SET enabled=true,daily_budget_idr=50,revision=1 WHERE singleton;
SET LOCAL ROLE service_role;
DO $media_test$ DECLARE actor uuid:='19800000-0000-4000-8000-000000000001'; sess uuid:='29800000-0000-4000-8000-000000000001'; req uuid:='69800000-0000-4000-8000-000000000003'; h text:=repeat('d',64); q jsonb; asset text; lease uuid:=gen_random_uuid(); old_lease uuid; BEGIN
 q:=public.reserve_ai_media_job(actor,sess,req,'identity.photo',null,h,3,1,50,40);
 IF q->>'state'<>'RESERVED' OR public.reserve_ai_media_job(actor,sess,req,'identity.photo',null,h,3,1,50,40)->>'replayed'<>'true' THEN RAISE EXCEPTION 'MEDIA_RESERVE';END IF;
 BEGIN PERFORM public.reserve_ai_media_job(actor,sess,gen_random_uuid(),'identity.photo',null,h,3,1,50,40);RAISE EXCEPTION 'MEDIA_BUDGET_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 q:=public.claim_ai_media_job(actor,req,h);
 IF q->>'admitted'<>'true' OR q->>'mode'<>'EDIT_IMAGE' OR public.claim_ai_media_job(actor,req,h)->>'admitted'<>'false' THEN RAISE EXCEPTION 'MEDIA_CLAIM';END IF;
 PERFORM public.transition_ai_media_job(actor,req,'RECEIPT','{"providerJobId":"job_test1234"}');
 q:=public.transition_ai_media_job(actor,req,'IMPORT_CLAIM',jsonb_build_object('sessionId',sess,'lease',lease));
 IF q->>'providerJobId'<>'job_test1234' OR public.transition_ai_media_job(actor,req,'IMPORT_CLAIM',jsonb_build_object('sessionId',sess,'lease',lease))->>'admitted'<>'false' THEN RAISE EXCEPTION 'MEDIA_IMPORT_CLAIM';END IF;
 PERFORM public.transition_ai_media_job(actor,req,'IMPORT_DEFER',jsonb_build_object('state','PROCESSING','lease',lease));
 old_lease:=lease;lease:=gen_random_uuid();
 PERFORM public.transition_ai_media_job(actor,req,'IMPORT_CLAIM',jsonb_build_object('sessionId',sess,'lease',lease));
 BEGIN PERFORM public.transition_ai_media_job(actor,req,'IMPORT_COMMIT',jsonb_build_object('path','https://example.invalid','digest',h,'mime','image/png','bytes',12,'lease',lease));RAISE EXCEPTION 'MEDIA_PATH_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 asset:='ai-private/'||actor||'/'||req||'/'||h||'.png';
 BEGIN PERFORM public.transition_ai_media_job(actor,req,'IMPORT_COMMIT',jsonb_build_object('path',asset,'digest',h,'mime','image/png','bytes',12,'lease',old_lease));RAISE EXCEPTION 'STALE_IMPORT_LEASE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.transition_ai_media_job(actor,req,'IMPORT_COMMIT',jsonb_build_object('path',asset,'digest',h,'mime','image/png','bytes',12,'lease',lease))->>'state'<>'IMPORTED' THEN RAISE EXCEPTION 'MEDIA_COMMIT';END IF;
END $media_test$;
RESET ROLE;
DO $media_acl$ BEGIN IF has_function_privilege('authenticated','public.claim_ai_media_job(uuid,uuid,text)','EXECUTE') OR has_function_privilege('anon','public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)','EXECUTE') OR has_table_privilege('service_role','gasbola_private.ai_media_jobs','UPDATE') THEN RAISE EXCEPTION 'MEDIA_ACL';END IF;END $media_acl$;




SET LOCAL ROLE authenticated;
DO $credit_balance$ DECLARE d jsonb; BEGIN
 d:=public.get_my_ai_promo_credit();
 IF d->>'available'<>'0' OR d->>'held'<>'20' OR d->>'spent'<>'60' OR d->>'cashValue'<>'false' OR d->>'paymentsEnabled'<>'false' OR jsonb_array_length(d->'events')<>6 THEN RAISE EXCEPTION 'CREDIT_BALANCE';END IF;
 BEGIN PERFORM gasbola_private.ai_credit_post('19800000-0000-4000-8000-000000000001','PROMOTION',gen_random_uuid(),'GRANT',100);RAISE EXCEPTION 'CREDIT_GRANT_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $credit_balance$;
RESET ROLE;
DO $credit_acl$ BEGIN
 IF has_table_privilege('authenticated','gasbola_private.ai_credit_event','SELECT') OR has_table_privilege('service_role','gasbola_private.ai_credit_account','UPDATE') OR has_function_privilege('authenticated','gasbola_private.ai_credit_post(uuid,text,uuid,text,integer)','EXECUTE') THEN RAISE EXCEPTION 'CREDIT_ACL';END IF;
END $credit_acl$;

SAVEPOINT cancel_fixture;
UPDATE gasbola_private.ai_execution_policy SET daily_budget_idr=500,user_daily_calls=20 WHERE singleton;
UPDATE gasbola_private.integration_provider_policy SET daily_calls=20,daily_budget_idr=500 WHERE provider_id='AIPORT_TEXT';
UPDATE gasbola_private.ai_media_policy SET daily_budget_idr=200 WHERE singleton;
SELECT gasbola_private.ai_credit_post('19800000-0000-4000-8000-000000000001','PROMOTION',gen_random_uuid(),'GRANT',60);
SET LOCAL ROLE authenticated;
DO $cancel_text$ DECLARE r uuid:='69800000-0000-4000-8000-000000000010'; q jsonb; BEGIN
 PERFORM public.reserve_ai_gateway_job(r,'identity.playerBio',null,repeat('e',64),3,1,50,20);
 q:=public.cancel_my_unclaimed_ai_job('TEXT',r);
 IF q->>'cancelled'<>'true' OR public.cancel_my_unclaimed_ai_job('TEXT',r) IS DISTINCT FROM q OR public.get_ai_gateway_job(r)->>'status'<>'CANCELLED' OR public.get_my_ai_promo_credit()->>'available'<>'60' THEN RAISE EXCEPTION 'CANCEL_TEXT';END IF;
 IF public.cancel_my_unclaimed_ai_job('TEXT','69800000-0000-4000-8000-000000000001')->>'cancelled'<>'false' THEN RAISE EXCEPTION 'UNKNOWN_CANCEL_BYPASS';END IF;
END $cancel_text$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $cancel_worker$ BEGIN
 IF public.claim_ai_gateway_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000010',repeat('e',64))->>'admitted'<>'false' THEN RAISE EXCEPTION 'CANCELLED_DISPATCH';END IF;
 PERFORM public.reserve_ai_media_job('19800000-0000-4000-8000-000000000001','29800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000011','identity.photo',null,repeat('f',64),3,1,50,40);
END $cancel_worker$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $cancel_media$ DECLARE r uuid:='69800000-0000-4000-8000-000000000011'; q jsonb; st jsonb; balance jsonb; BEGIN
 q:=public.cancel_my_unclaimed_ai_job('MEDIA',r);
 st:=public.get_ai_media_job(r);
 balance:=public.get_my_ai_promo_credit();
 IF q->>'cancelled'<>'true' OR st->>'state'<>'CANCELLED' OR balance->>'available'<>'60' THEN RAISE EXCEPTION 'CANCEL_MEDIA: state %, available %',st->>'state',balance->>'available';END IF;
 IF public.cancel_my_unclaimed_ai_job('MEDIA',r) IS DISTINCT FROM q THEN RAISE EXCEPTION 'CANCEL_MEDIA_REPLAY';END IF;
END $cancel_media$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $cancel_media_worker$ BEGIN
 IF public.claim_ai_media_job('19800000-0000-4000-8000-000000000001','69800000-0000-4000-8000-000000000011',repeat('f',64))->>'admitted'<>'false' THEN RAISE EXCEPTION 'CANCELLED_MEDIA_DISPATCH';END IF;
END $cancel_media_worker$;
RESET ROLE;
ROLLBACK TO SAVEPOINT cancel_fixture;
RELEASE SAVEPOINT cancel_fixture;
-- Reconcile synthetic known receipt, without changing reservation or provider state.
SET LOCAL ROLE authenticated;
DO $billing_test$ DECLARE j uuid:='69800000-0000-4000-8000-000000000003'; r jsonb; h jsonb; BEGIN
 BEGIN PERFORM public.record_my_ai_billing_evidence('MEDIA',j,'job_wrong1234','statement-test-001','41.1250');RAISE EXCEPTION 'BILLING_RECEIPT_BYPASS';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.record_my_ai_billing_evidence('MEDIA',j,'job_test1234','statement-test-001','41.1250');
 IF r->>'actualBillingVerified'<>'false' OR r->>'operatorRecorded'<>'true' OR (r->>'amountIdr')::numeric<>41.125 OR public.record_my_ai_billing_evidence('MEDIA',j,'job_test1234','statement-test-001','41.125') IS DISTINCT FROM r THEN RAISE EXCEPTION 'BILLING_REPLAY';END IF;
 BEGIN PERFORM public.record_my_ai_billing_evidence('MEDIA',j,'job_test1234','statement-test-001','42');RAISE EXCEPTION 'BILLING_MUTATION';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 h:=public.get_my_ai_billing_evidence((clock_timestamp() AT TIME ZONE 'UTC')::date);
 IF jsonb_array_length(h->'jobs')<>3 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(h->'jobs') x WHERE x->>'requestId'=j::text AND x->>'state'='IMPORTED' AND x->>'estimatedIdr'='50' AND (x->>'operatorAmountIdr')::numeric=41.125) THEN RAISE EXCEPTION 'BILLING_READ';END IF;
END $billing_test$;
RESET ROLE;
-- Recovery across a different valid session does not recreate a paid request.
INSERT INTO auth.sessions(id,user_id,not_after) VALUES('29800000-0000-4000-8000-000000000003','19800000-0000-4000-8000-000000000001',now()+interval '1 hour');
UPDATE gasbola_private.ai_media_jobs SET state='IMPORTING',storage_path=null,asset_digest=null,asset_mime=null,asset_bytes=null,import_lease=gen_random_uuid(),import_session='29800000-0000-4000-8000-000000000001',import_expires_at=now()-interval '1 minute' WHERE request_id='69800000-0000-4000-8000-000000000003';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $resume_test$ DECLARE j uuid:='69800000-0000-4000-8000-000000000003'; h jsonb; BEGIN
 IF public.get_ai_media_job(j)->>'canImport'<>'true' OR public.get_ai_media_resume_scope(j)->>'sessionId'<>'29800000-0000-4000-8000-000000000003' THEN RAISE EXCEPTION 'MEDIA_RESUME';END IF;
 h:=public.list_my_ai_media_jobs('identity.photo',null,20);
 IF jsonb_array_length(h->'jobs')<>1 OR h->'jobs'->0 ? 'providerJobId' OR h->'jobs'->0 ? 'path' THEN RAISE EXCEPTION 'MEDIA_HISTORY';END IF;
END $resume_test$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $lease_reclaim$ DECLARE a uuid:='19800000-0000-4000-8000-000000000001'; j uuid:='69800000-0000-4000-8000-000000000003'; s uuid:='29800000-0000-4000-8000-000000000003'; l uuid:=gen_random_uuid(); BEGIN
 IF public.get_ai_media_worker_context(a,j,s)->>'sessionId'<>s::text OR public.transition_ai_media_job(a,j,'IMPORT_CLAIM',jsonb_build_object('sessionId',s,'lease',l))->>'admitted'<>'true' THEN RAISE EXCEPTION 'MEDIA_RECLAIM';END IF;
END $lease_reclaim$;
RESET ROLE;
UPDATE gasbola_private.platform_admins SET active=false WHERE user_id='19800000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $history_revoked$ BEGIN BEGIN PERFORM public.list_my_ai_gateway_jobs('identity.playerBio',null,20);RAISE EXCEPTION 'HISTORY_REVOKED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $history_revoked$;
RESET ROLE;
DO $storage_guard$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='gasbola_ai_private_worker_only' AND permissive='RESTRICTIVE' AND cmd='ALL') THEN RAISE EXCEPTION 'AI_STORAGE_GUARD';END IF;
END $storage_guard$;
SELECT 'CANONICAL_AI_GATEWAY_PASS' result;
ROLLBACK;
