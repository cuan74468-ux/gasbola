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
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19700000-0000-4000-8000-000000000001' AND task_id='identity.logo';
SET LOCAL ROLE service_role;
DO $revoked$ BEGIN
 BEGIN PERFORM public.customer_ai_media_quote('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000001','identity.logo','39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'CUSTOMER_MEDIA_REVOKED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $revoked$;
RESET ROLE;
DO $no_write$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE actor_id::text LIKE '19700000-%') OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id::text LIKE '19700000-%') THEN RAISE EXCEPTION 'CUSTOMER_MEDIA_QUOTE_MUTATED_LEDGER';END IF;
END $no_write$;
SELECT 'CANONICAL_CUSTOMER_MEDIA_QUOTE_PASS' result;
ROLLBACK;
