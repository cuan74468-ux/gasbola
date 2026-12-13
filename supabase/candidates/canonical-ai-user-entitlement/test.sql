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
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $owner$ DECLARE q jsonb; BEGIN
 q:=public.get_my_ai_service_entitlement('identity.playerBio',null);
 IF q->>'available'<>'50' OR q->>'policyEnabled'<>'false' OR q->>'entitled'<>'false' OR q->>'executionEnabled'<>'false' OR q->>'paymentsEnabled'<>'false' OR q->>'sufficientCredit'<>'false' THEN RAISE EXCEPTION 'ENT_DEFAULT_OFF';END IF;
 q:=public.get_my_ai_service_entitlement('identity.logo','39600000-0000-4000-8000-000000000001');
 IF q->>'scopeEligible'<>'true' THEN RAISE EXCEPTION 'ENT_OWNER_SCOPE';END IF;
 BEGIN PERFORM public.get_ai_gateway_control();RAISE EXCEPTION 'ENT_ADMIN_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.quote_ai_gateway_job('identity.playerBio',null);RAISE EXCEPTION 'ENT_QUOTE_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN UPDATE gasbola_private.ai_user_access_policy SET enabled=true;RAISE EXCEPTION 'ENT_POLICY_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN INSERT INTO gasbola_private.ai_user_entitlement VALUES('19600000-0000-4000-8000-000000000001','identity.playerBio',true);RAISE EXCEPTION 'ENT_SELF_GRANT';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $owner$;
RESET ROLE;
-- Isolated privileged fixture only; even with positive grant, this read model cannot execute.
UPDATE gasbola_private.ai_user_access_policy SET enabled=true;
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_user_entitlement VALUES('19600000-0000-4000-8000-000000000001','identity.playerBio',true);
SET LOCAL ROLE authenticated;
DO $positive$ DECLARE q jsonb; BEGIN
 q:=public.get_my_ai_service_entitlement('identity.playerBio',null);
 IF q->>'entitled'<>'true' OR q->>'policyEnabled'<>'true' OR q->>'sufficientCredit'<>'true' OR q->>'executionEnabled'<>'false' THEN RAISE EXCEPTION 'ENT_POSITIVE_READ_ONLY';END IF;
 BEGIN PERFORM public.reserve_ai_gateway_job(gen_random_uuid(),'identity.playerBio',null,repeat('a',64),0,0,50,10);RAISE EXCEPTION 'ENT_RESERVE_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $positive$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $member$ DECLARE q jsonb; BEGIN
 q:=public.get_my_ai_service_entitlement('identity.playerBio',null);
 IF q->>'available'<>'7' OR q->>'entitled'<>'false' OR q->>'sufficientCredit'<>'false' THEN RAISE EXCEPTION 'ENT_CROSS_ACCOUNT';END IF;
 PERFORM public.get_my_ai_service_entitlement('agenda.training','39600000-0000-4000-8000-000000000001');
 BEGIN PERFORM public.get_my_ai_service_entitlement('identity.logo','39600000-0000-4000-8000-000000000001');RAISE EXCEPTION 'ENT_OWNER_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.get_my_ai_service_entitlement('agenda.training',gen_random_uuid());RAISE EXCEPTION 'ENT_CROSS_CLUB';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.get_my_ai_service_entitlement('identity.photo',null);RAISE EXCEPTION 'ENT_ADAPTER_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.get_my_ai_service_entitlement('identity.playerBio','39600000-0000-4000-8000-000000000001');RAISE EXCEPTION 'ENT_SELF_SCOPE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $member$;
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000004","is_anonymous":false}',true);
DO $expired$ BEGIN
 BEGIN PERFORM public.get_my_ai_service_entitlement('identity.playerBio',null);RAISE EXCEPTION 'ENT_EXPIRED_SESSION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $expired$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000003","session_id":"29600000-0000-4000-8000-000000000003","is_anonymous":true}',true);
DO $anonymous$ BEGIN
 BEGIN PERFORM public.get_my_ai_service_entitlement('identity.playerBio',null);RAISE EXCEPTION 'ENT_ANONYMOUS_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $anonymous$;
RESET ROLE;
DO $ledger$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id IN ('19600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002'))<>2 THEN RAISE EXCEPTION 'ENT_LEDGER_MUTATED';END IF;
 IF has_function_privilege('anon','public.get_my_ai_service_entitlement(text,uuid)','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.ai_user_entitlement','INSERT') THEN RAISE EXCEPTION 'ENT_GRANT_LEAK';END IF;
END $ledger$;
SELECT 'CANONICAL_AI_USER_ENTITLEMENT_READ_PASS' result;
ROLLBACK;
