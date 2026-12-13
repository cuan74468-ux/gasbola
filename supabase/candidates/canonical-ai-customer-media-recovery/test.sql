-- Isolated rollback-only fixtures. No real customers, no provider.
BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19700000-0000-4000-8000-000000000001','authenticated','authenticated','media-owner@example.invalid',false),
('19700000-0000-4000-8000-000000000002','authenticated','authenticated','media-match@example.invalid',false),
('19700000-0000-4000-8000-000000000003','authenticated','authenticated','media-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000004','19700000-0000-4000-8000-000000000001',now()-interval '1 hour');
INSERT INTO public.profiles(user_id,display_name) VALUES
('19700000-0000-4000-8000-000000000001','Media Owner'),('19700000-0000-4000-8000-000000000002','Media Match'),('19700000-0000-4000-8000-000000000003','Media Outsider');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39700000-0000-4000-8000-000000000001','Media Club','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MATCH_ADMIN','APPROVED');
DO $acl$ BEGIN
 IF has_function_privilege('authenticated','public.customer_ai_media_quote(uuid,uuid,text,uuid)','EXECUTE')
 OR has_function_privilege('anon','public.customer_ai_media_quote(uuid,uuid,text,uuid)','EXECUTE')
 OR NOT has_function_privilege('service_role','public.customer_ai_media_quote(uuid,uuid,text,uuid)','EXECUTE')
 OR has_function_privilege('service_role','gasbola_private.ai_customer_media_scope(uuid,uuid,text,uuid)','EXECUTE') THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_ACL';END IF;
END $acl$;
SET LOCAL ROLE service_role;
DO $off$ BEGIN
 BEGIN PERFORM public.customer_ai_media_quote('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000001','identity.logo','39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'CUSTOMER_MEDIA_DEFAULT_OFF';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $off$;
RESET ROLE;
UPDATE gasbola_private.ai_user_access_policy SET enabled=true;
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_user_entitlement(actor_id,task_id,enabled)
SELECT actor,task,true FROM (VALUES ('19700000-0000-4000-8000-000000000001'::uuid),('19700000-0000-4000-8000-000000000002'::uuid),('19700000-0000-4000-8000-000000000003'::uuid)) a(actor)
CROSS JOIN (VALUES ('identity.logo'),('media.video'),('identity.jersey')) b(task);
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES ('identity.logo',7),('media.video',10),('identity.jersey',8);
INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES
('identity.logo','TEXT_IMAGE','gpt-image-2','1k',100),('media.video','TEXT_VIDEO','seedance-2.0-fast','720p',150);
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=1000,estimated_idr_per_call=200,user_daily_calls=10,revision=3 WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET enabled=true,daily_budget_idr=500,revision=2 WHERE singleton;
SET LOCAL ROLE service_role;
DO $cases$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';b uuid:='19700000-0000-4000-8000-000000000002';bs uuid:='29700000-0000-4000-8000-000000000002';c uuid:='39700000-0000-4000-8000-000000000001';q jsonb; BEGIN
 q:=public.customer_ai_media_quote(a,s,'identity.logo',c);
 IF q->>'contract'<>'GASBOLA_CUSTOMER_MEDIA_QUOTE_V1' OR q->>'role'<>'OWNER' OR q->>'creditUnits'<>'7' OR q->>'dispatchEnabled'<>'false' THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_OWNER_QUOTE';END IF;
 q:=public.customer_ai_media_quote(b,bs,'media.video',c);
 IF q->>'role'<>'MATCH_ADMIN' OR q->>'creditUnits'<>'10' OR q->>'mode'<>'TEXT_VIDEO' THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_MATCH_QUOTE';END IF;
 BEGIN PERFORM public.customer_ai_media_quote(b,bs,'identity.logo',c);RAISE EXCEPTION 'CUSTOMER_MEDIA_OWNER_ONLY';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_quote(a,bs,'identity.logo',c);RAISE EXCEPTION 'CUSTOMER_MEDIA_WRONG_SESSION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_quote(a,'29700000-0000-4000-8000-000000000004','identity.logo',c);RAISE EXCEPTION 'CUSTOMER_MEDIA_EXPIRED_SESSION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_quote(a,s,'identity.jersey',c);RAISE EXCEPTION 'CUSTOMER_MEDIA_JERSEY_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_quote('19700000-0000-4000-8000-000000000003','29700000-0000-4000-8000-000000000003','media.video',c);RAISE EXCEPTION 'CUSTOMER_MEDIA_OUTSIDER';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $cases$;
RESET ROLE;
-- Existing quote is enabled; admission independently off.
SELECT gasbola_private.ai_credit_post('19700000-0000-4000-8000-000000000001','PROMOTION','79700000-0000-4000-8000-000000000001','GRANT',20);
DO $acl2$ BEGIN
 IF has_function_privilege('authenticated','public.customer_ai_media_reserve(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer)','EXECUTE') OR has_function_privilege('anon','public.customer_ai_media_claim(uuid,uuid,uuid,text)','EXECUTE') OR NOT has_function_privilege('service_role','public.customer_ai_media_cancel(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'MEDIA_ADMISSION_ACL';END IF;
END $acl2$;
SET LOCAL ROLE service_role;
DO $off2$ BEGIN
 BEGIN PERFORM public.customer_ai_media_reserve('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000001',gen_random_uuid(),'identity.logo','39700000-0000-4000-8000-000000000001',repeat('a',64),3,2,100,7);RAISE EXCEPTION 'MEDIA_ADMISSION_DEFAULT_OFF';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $off2$;
RESET ROLE;
UPDATE gasbola_private.ai_media_policy SET customer_admission_enabled=true;
SET LOCAL ROLE service_role;
DO $reserve$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000001';c uuid:='39700000-0000-4000-8000-000000000001';b uuid:='19700000-0000-4000-8000-000000000002';bs uuid:='29700000-0000-4000-8000-000000000002'; BEGIN
 BEGIN PERFORM public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('a',64),3,2,100,0);RAISE EXCEPTION 'MEDIA_FREE_RESERVATION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('a',64),3,2,100,6);RAISE EXCEPTION 'MEDIA_STALE_CREDIT';EXCEPTION WHEN serialization_failure THEN NULL;END;
 IF public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('a',64),3,2,100,7)->>'state'<>'RESERVED' THEN RAISE EXCEPTION 'MEDIA_RESERVE';END IF;
 IF public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('a',64),3,2,100,7)->>'replayed'<>'true' THEN RAISE EXCEPTION 'MEDIA_REPLAY';END IF;
 BEGIN PERFORM public.customer_ai_media_reserve(a,s,gen_random_uuid(),'identity.logo',c,repeat('b',64),3,2,100,7);RAISE EXCEPTION 'MEDIA_DUPLICATE';EXCEPTION WHEN unique_violation THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_reserve(b,bs,gen_random_uuid(),'identity.logo',c,repeat('b',64),3,2,100,7);RAISE EXCEPTION 'MEDIA_ROLE_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.claim_ai_media_job(a,r,repeat('a',64));RAISE EXCEPTION 'MEDIA_ADMIN_CLAIM_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_media_status(b,bs,r)->>'state'<>'NOT_FOUND' THEN RAISE EXCEPTION 'MEDIA_CROSS_ACTOR';END IF;
 BEGIN PERFORM public.customer_ai_media_cancel(b,bs,r);RAISE EXCEPTION 'MEDIA_CROSS_CANCEL';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $reserve$;
RESET ROLE;
DO $hold$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001' AND available=13 AND held=7 AND spent=0) THEN RAISE EXCEPTION 'MEDIA_HOLD';END IF;
END $hold$;
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19700000-0000-4000-8000-000000000001' AND task_id='identity.logo';
SET LOCAL ROLE service_role;
DO $recover$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000001';c uuid:='39700000-0000-4000-8000-000000000001'; BEGIN
 BEGIN PERFORM public.customer_ai_media_claim(a,s,r,repeat('a',64));RAISE EXCEPTION 'MEDIA_REVOKED_CLAIM';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_media_status(a,s,r)->>'state'<>'RESERVED' OR jsonb_array_length(public.customer_ai_media_history(a,s,'identity.logo',c,20)->'jobs')<>1 THEN RAISE EXCEPTION 'MEDIA_RECOVERY';END IF;
 IF public.customer_ai_media_cancel(a,s,r)->>'cancelled'<>'true' OR public.customer_ai_media_cancel(a,s,r)->>'cancelled'<>'true' THEN RAISE EXCEPTION 'MEDIA_CANCEL_REPLAY';END IF;
END $recover$;
RESET ROLE;
DO $released$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001' AND available=20 AND held=0 AND spent=0) OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id='19700000-0000-4000-8000-000000000001' AND modality='MEDIA' AND kind='RELEASE')<>1 THEN RAISE EXCEPTION 'MEDIA_RELEASE';END IF;
END $released$;
UPDATE gasbola_private.ai_user_entitlement SET enabled=true WHERE actor_id='19700000-0000-4000-8000-000000000001' AND task_id='identity.logo';
SET LOCAL ROLE service_role;
DO $claim$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000002';c uuid:='39700000-0000-4000-8000-000000000001'; BEGIN
 PERFORM public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('b',64),3,2,100,7);
 IF public.customer_ai_media_claim(a,s,r,repeat('b',64))->>'admitted'<>'true' THEN RAISE EXCEPTION 'MEDIA_CLAIM';END IF;
 IF public.customer_ai_media_claim(a,s,r,repeat('b',64))->>'admitted'<>'false' OR public.customer_ai_media_cancel(a,s,r)->>'cancelled'<>'false' THEN RAISE EXCEPTION 'MEDIA_INFLIGHT_FENCE';END IF;
 BEGIN PERFORM public.transition_ai_media_job(a,r,'UNKNOWN','{}'::jsonb);RAISE EXCEPTION 'MEDIA_ADMIN_TRANSITION_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $claim$;
RESET ROLE;
DO $last$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001' AND available=13 AND held=7 AND spent=0) OR (SELECT count(*) FROM gasbola_private.ai_media_jobs WHERE actor_id='19700000-0000-4000-8000-000000000001' AND access_origin='CUSTOMER')<>2 THEN RAISE EXCEPTION 'MEDIA_INFLIGHT_CREDIT';END IF;
END $last$;
-- Existing fixture ends with a claimed customer logo and one prior cancelled job.
DO $acl$ BEGIN
 IF has_function_privilege('authenticated','public.customer_ai_media_transition(uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('anon','public.customer_ai_media_asset(uuid,uuid,uuid)','EXECUTE') OR NOT has_function_privilege('service_role','public.customer_ai_media_context(uuid,uuid,uuid)','EXECUTE') THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_RECOVERY_ACL';END IF;
END $acl$;
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19700000-0000-4000-8000-000000000001' AND task_id='identity.logo';
UPDATE gasbola_private.ai_media_policy SET customer_admission_enabled=false,enabled=false;
UPDATE gasbola_private.ai_execution_policy SET enabled=false;
SET LOCAL ROLE service_role;
DO $import$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000002';b uuid:='19700000-0000-4000-8000-000000000002';bs uuid:='29700000-0000-4000-8000-000000000002';lease uuid:=gen_random_uuid(); d text:=repeat('c',64); asset jsonb; BEGIN
 IF public.customer_ai_media_transition(a,r,'RECEIPT','{"providerJobId":"job_customer_test1"}')->>'state'<>'PENDING' THEN RAISE EXCEPTION 'CUSTOMER_RECEIPT';END IF;
 IF public.customer_ai_media_transition(a,r,'RECEIPT','{"providerJobId":"job_customer_test1"}')->>'state'<>'PENDING' THEN RAISE EXCEPTION 'CUSTOMER_RECEIPT_REPLAY';END IF;
 IF public.customer_ai_media_status(a,s,r)->>'canImport'<>'true' THEN RAISE EXCEPTION 'CUSTOMER_REVOKED_IMPORT';END IF;
 BEGIN PERFORM public.customer_ai_media_context(b,bs,r);RAISE EXCEPTION 'CUSTOMER_CONTEXT_CROSS_ACTOR';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_media_context(a,s,r)->>'actor'<>a::text THEN RAISE EXCEPTION 'CUSTOMER_CONTEXT';END IF;
 IF public.customer_ai_media_transition(a,r,'IMPORT_CLAIM',jsonb_build_object('sessionId',s,'lease',lease))->>'admitted'<>'true' THEN RAISE EXCEPTION 'CUSTOMER_IMPORT_CLAIM';END IF;
 IF public.customer_ai_media_transition(a,r,'IMPORT_CLAIM',jsonb_build_object('sessionId',s,'lease',gen_random_uuid()))->>'admitted'<>'false' THEN RAISE EXCEPTION 'CUSTOMER_DUPLICATE_IMPORT';END IF;
 asset:=jsonb_build_object('path','ai-private/'||a::text||'/'||r::text||'/'||d||'.png','digest',d,'mime','image/png','bytes',20,'lease',lease);
 BEGIN PERFORM public.customer_ai_media_transition(a,r,'IMPORT_COMMIT',asset||jsonb_build_object('lease',gen_random_uuid()));RAISE EXCEPTION 'CUSTOMER_IMPORT_LEASE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_media_transition(a,r,'IMPORT_COMMIT',asset||jsonb_build_object('path','other/asset.png'));RAISE EXCEPTION 'CUSTOMER_IMPORT_PATH';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 IF public.customer_ai_media_transition(a,r,'IMPORT_COMMIT',asset)->>'state'<>'IMPORTED' THEN RAISE EXCEPTION 'CUSTOMER_IMPORT_COMMIT';END IF;
 IF public.customer_ai_media_status(a,s,r)->>'assetReady'<>'false' THEN RAISE EXCEPTION 'CUSTOMER_REVOKED_ASSET';END IF;
 BEGIN PERFORM public.customer_ai_media_asset(a,s,r);RAISE EXCEPTION 'CUSTOMER_REVOKED_DOWNLOAD';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $import$;
RESET ROLE;
DO $capture$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001' AND available=13 AND held=0 AND spent=7)
 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id='19700000-0000-4000-8000-000000000001' AND modality='MEDIA' AND kind='CAPTURE')<>1 THEN RAISE EXCEPTION 'CUSTOMER_CAPTURE';END IF;
END $capture$;
UPDATE gasbola_private.ai_user_entitlement SET enabled=true WHERE actor_id='19700000-0000-4000-8000-000000000001' AND task_id='identity.logo';
SET LOCAL ROLE service_role;
DO $download$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000002'; BEGIN
 IF public.customer_ai_media_status(a,s,r)->>'assetReady'<>'true' OR public.customer_ai_media_asset(a,s,r)->>'digest'<>repeat('c',64) THEN RAISE EXCEPTION 'CUSTOMER_ASSET_READ';END IF;
END $download$;
RESET ROLE;
UPDATE gasbola_private.ai_execution_policy SET enabled=true;
UPDATE gasbola_private.ai_media_policy SET enabled=true,customer_admission_enabled=true;
SET LOCAL ROLE service_role;
DO $failed$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001';s uuid:='29700000-0000-4000-8000-000000000001';r uuid:='69700000-0000-4000-8000-000000000003';c uuid:='39700000-0000-4000-8000-000000000001';lease uuid:=gen_random_uuid(); BEGIN
 PERFORM public.customer_ai_media_reserve(a,s,r,'identity.logo',c,repeat('d',64),3,2,100,7);
 PERFORM public.customer_ai_media_claim(a,s,r,repeat('d',64));
 PERFORM public.customer_ai_media_transition(a,r,'RECEIPT','{"providerJobId":"job_customer_test2"}');
 PERFORM public.customer_ai_media_transition(a,r,'IMPORT_CLAIM',jsonb_build_object('sessionId',s,'lease',lease));
 IF public.customer_ai_media_transition(a,r,'IMPORT_DEFER',jsonb_build_object('state','PROVIDER_FAILED','lease',lease))->>'state'<>'PROVIDER_FAILED' THEN RAISE EXCEPTION 'CUSTOMER_PROVIDER_FAILURE';END IF;
END $failed$;
RESET ROLE;
DO $released$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001' AND available=13 AND held=0 AND spent=7)
 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id='19700000-0000-4000-8000-000000000001' AND modality='MEDIA' AND kind='RELEASE')<>2 THEN RAISE EXCEPTION 'CUSTOMER_FAILURE_RELEASE';END IF;
END $released$;
UPDATE public.club_memberships SET role='MATCH_ADMIN' WHERE id='49700000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $removed$ BEGIN
 BEGIN PERFORM public.customer_ai_media_asset('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000002');RAISE EXCEPTION 'CUSTOMER_REMOVED_DOWNLOAD';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $removed$;
RESET ROLE;
SELECT 'CANONICAL_CUSTOMER_MEDIA_RECOVERY_PASS' result;
ROLLBACK;
