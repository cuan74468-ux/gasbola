-- Isolated rollback-only fixture; exercises actual existing reservation RPCs and credit triggers.
BEGIN;
DO $off$ BEGIN
 IF (SELECT enabled FROM gasbola_private.ai_execution_policy WHERE singleton)
 OR (SELECT enabled FROM gasbola_private.ai_media_policy WHERE singleton)
 OR (SELECT enabled FROM gasbola_private.ai_credit_policy WHERE singleton)
 THEN RAISE EXCEPTION 'FENCE_POLICY_NOT_OFF'; END IF;
 IF (SELECT count(*) FROM pg_index WHERE indexrelid IN ('gasbola_private.ai_text_one_open_scope_idx'::regclass,'gasbola_private.ai_media_one_open_scope_idx'::regclass) AND indisunique AND indnullsnotdistinct AND indisvalid)<>2 THEN RAISE EXCEPTION 'FENCE_INDEX_INVALID'; END IF;
END $off$;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES('19700000-0000-4000-8000-000000000001','authenticated','authenticated','fence-ci@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000001',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19700000-0000-4000-8000-000000000001',true);
INSERT INTO public.profiles(user_id,display_name) VALUES('19700000-0000-4000-8000-000000000001','Fence CI');
UPDATE gasbola_private.integration_provider_policy SET model_id='deepseek-v4-flash',daily_calls=10,daily_budget_idr=1000,revision=1 WHERE provider_id='AIPORT_TEXT';
INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens) VALUES('identity.playerBio','AIPORT_TEXT','deepseek-v4-flash',50,256);
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=1000,estimated_idr_per_call=50,user_daily_calls=10,revision=3 WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET enabled=true,daily_budget_idr=1000,revision=1 WHERE singleton;
INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES('identity.photo','EDIT_IMAGE','gpt-image-2-img2img','1k',50);
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.playerBio',20),('identity.photo',40);
SELECT gasbola_private.ai_credit_post('19700000-0000-4000-8000-000000000001','PROMOTION','79700000-0000-4000-8000-000000000001','GRANT',100);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $first$ DECLARE q jsonb; BEGIN
 q:=public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('a',64),3,1,50,20);
 IF q->>'status'<>'RESERVED' OR public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000001','identity.playerBio',null,repeat('a',64),3,1,50,20)->>'replayed'<>'true' THEN RAISE EXCEPTION 'FENCE_REPLAY';END IF;
END $first$;
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $second_session$ DECLARE c text; BEGIN
 BEGIN PERFORM public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000002','identity.playerBio',null,repeat('b',64),3,1,50,20);RAISE EXCEPTION 'FENCE_TEXT_DUPLICATE';
 EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS c=CONSTRAINT_NAME;IF c<>'ai_text_one_open_scope_idx' THEN RAISE;END IF;END;
 IF public.get_my_ai_promo_credit()->>'available'<>'80' THEN RAISE EXCEPTION 'FENCE_EXTRA_HOLD';END IF;
 IF public.cancel_my_unclaimed_ai_job('TEXT','69700000-0000-4000-8000-000000000001')->>'cancelled'<>'true' THEN RAISE EXCEPTION 'FENCE_CANCEL';END IF;
 IF public.get_my_ai_promo_credit()->>'available'<>'100' THEN RAISE EXCEPTION 'FENCE_RELEASE';END IF;
 PERFORM public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000002','identity.playerBio',null,repeat('b',64),3,1,50,20);
END $second_session$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $unknown_text$ BEGIN
 IF public.claim_ai_gateway_job('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000002',repeat('b',64))->>'admitted'<>'true' THEN RAISE EXCEPTION 'FENCE_CLAIM'; END IF;
 PERFORM public.settle_ai_gateway_job('19700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000002','UNKNOWN',null);
END $unknown_text$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $unknown_block$ DECLARE c text; BEGIN
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('c',64),3,1,50,20);RAISE EXCEPTION 'FENCE_UNKNOWN_TEXT_BYPASS';
 EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS c=CONSTRAINT_NAME;IF c<>'ai_text_one_open_scope_idx' THEN RAISE;END IF;END;
 IF public.cancel_my_unclaimed_ai_job('TEXT','69700000-0000-4000-8000-000000000002')->>'cancelled'<>'false' THEN RAISE EXCEPTION 'FENCE_UNKNOWN_CANCEL';END IF;
END $unknown_block$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $media$ DECLARE a uuid:='19700000-0000-4000-8000-000000000001'; s1 uuid:='29700000-0000-4000-8000-000000000001'; s2 uuid:='29700000-0000-4000-8000-000000000002'; r uuid:='69700000-0000-4000-8000-000000000003'; c text; BEGIN
 IF public.reserve_ai_media_job(a,s1,r,'identity.photo',null,repeat('d',64),3,1,50,40)->>'state'<>'RESERVED' THEN RAISE EXCEPTION 'FENCE_MEDIA_RESERVE';END IF;
 IF public.reserve_ai_media_job(a,s1,r,'identity.photo',null,repeat('d',64),3,1,50,40)->>'replayed'<>'true' THEN RAISE EXCEPTION 'FENCE_MEDIA_REPLAY';END IF;
 BEGIN PERFORM public.reserve_ai_media_job(a,s2,gen_random_uuid(),'identity.photo',null,repeat('e',64),3,1,50,40);RAISE EXCEPTION 'FENCE_MEDIA_DUPLICATE';
 EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS c=CONSTRAINT_NAME;IF c<>'ai_media_one_open_scope_idx' THEN RAISE;END IF;END;
 IF public.claim_ai_media_job(a,r,repeat('d',64))->>'admitted'<>'true' THEN RAISE EXCEPTION 'FENCE_MEDIA_CLAIM';END IF;
 PERFORM public.transition_ai_media_job(a,r,'UNKNOWN','{}');
 BEGIN PERFORM public.reserve_ai_media_job(a,s2,gen_random_uuid(),'identity.photo',null,repeat('f',64),3,1,50,40);RAISE EXCEPTION 'FENCE_UNKNOWN_MEDIA_BYPASS';
 EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS c=CONSTRAINT_NAME;IF c<>'ai_media_one_open_scope_idx' THEN RAISE;END IF;END;
END $media$;
RESET ROLE;
DO $ledger$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.ai_gateway_jobs WHERE actor_id='19700000-0000-4000-8000-000000000001')<>2
 OR (SELECT count(*) FROM gasbola_private.ai_media_jobs WHERE actor_id='19700000-0000-4000-8000-000000000001')<>1
 OR (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001')<>60
 OR (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001')<>40
 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id='19700000-0000-4000-8000-000000000001' AND kind='HOLD')<>3
 THEN RAISE EXCEPTION 'FENCE_LEDGER_INTEGRITY';END IF;
END $ledger$;
SELECT 'CANONICAL_AI_OPEN_JOB_FENCE_PASS' result;
ROLLBACK;
