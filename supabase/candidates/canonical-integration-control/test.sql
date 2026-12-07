-- Isolated synthetic integration control authorization, idempotency and rollback test.
BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19400000-0000-4000-8000-000000000001','authenticated','authenticated','integration-admin@example.invalid',false),
('19400000-0000-4000-8000-000000000002','authenticated','authenticated','integration-member@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29400000-0000-4000-8000-000000000001','19400000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29400000-0000-4000-8000-000000000002','19400000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19400000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19400000-0000-4000-8000-000000000001","session_id":"29400000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE s jsonb;r jsonb;req uuid:='69400000-0000-4000-8000-000000000001';BEGIN
 s:=public.get_integration_control();
 IF s->>'executionEnabled'<>'false' OR s->>'paymentEnabled'<>'false' OR (jsonb_array_length(s->'providers')<>13 AND NOT (jsonb_array_length(s->'providers')=14 AND s->'providers' @> '[{"id":"AIPORT_TEXT","capability":"TEXT","label":"AIport"}]'::jsonb)) THEN RAISE EXCEPTION 'CONTROL_CONTRACT';END IF;
 r:=public.save_integration_policy('GEMINI_TEXT',0,req,'gemini-test-model',5,10000);
 IF r->>'revision'<>'1' OR r->>'executionEnabled'<>'false' OR public.save_integration_policy('GEMINI_TEXT',0,req,'gemini-test-model',5,10000) IS DISTINCT FROM r THEN RAISE EXCEPTION 'CONTROL_REPLAY';END IF;
 BEGIN PERFORM public.save_integration_policy('DEEPSEEK_TEXT',0,req,'test',5,10000);RAISE EXCEPTION 'REQUEST_REUSE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_integration_policy('GEMINI_TEXT',0,gen_random_uuid(),'test',5,10000);RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.save_integration_policy('CLAUDE_TEXT',0,gen_random_uuid(),'sk-secret-test',5,10000);RAISE EXCEPTION 'SECRET_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_integration_policy('WHATSAPP',0,gen_random_uuid(),'test',5,10000);RAISE EXCEPTION 'WRONG_CAPABILITY';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_integration_policy('CLAUDE_TEXT',0,gen_random_uuid(),'test',5,0);RAISE EXCEPTION 'UNBOUNDED_POLICY';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN UPDATE gasbola_private.integration_provider_policy SET daily_calls=100;RAISE EXCEPTION 'DIRECT_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19400000-0000-4000-8000-000000000002","session_id":"29400000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_integration_control();RAISE EXCEPTION 'MEMBER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_integration_policy('GEMINI_TEXT',1,gen_random_uuid(),'test',1,1);RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
UPDATE gasbola_private.platform_admins SET active=false WHERE user_id='19400000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19400000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19400000-0000-4000-8000-000000000001","session_id":"29400000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ BEGIN BEGIN PERFORM public.get_integration_control();RAISE EXCEPTION 'REVOKED_ADMIN';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.integration_policy_audit)<>1 OR has_function_privilege('anon','public.get_integration_control()','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.integration_provider_policy','SELECT') THEN RAISE EXCEPTION 'CONTROL_AUDIT_ACL';END IF;
END $$;
SELECT 'CANONICAL_INTEGRATION_CONTROL_PASS' result;
ROLLBACK;
