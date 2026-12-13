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
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19600000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $deny$ BEGIN
 BEGIN PERFORM public.get_ai_customer_entitlement_admin('Ent',null);RAISE EXCEPTION 'ENT_ADMIN_READ_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_ai_customer_entitlement_admin(gen_random_uuid(),'19600000-0000-4000-8000-000000000002','identity.playerBio',0,true,'test deny');RAISE EXCEPTION 'ENT_ADMIN_WRITE_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $deny$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $admin$ DECLARE target uuid:='19600000-0000-4000-8000-000000000002'; req uuid:='69600000-0000-4000-8000-000000000021'; q jsonb; BEGIN
 q:=public.get_ai_customer_entitlement_admin('Ent',null);
 IF jsonb_array_length(q->'accounts')<>1 OR q->'accounts'->0->>'id'<>target::text OR q->>'policyEnabled'<>'false' THEN RAISE EXCEPTION 'ENT_ADMIN_SEARCH';END IF;
 q:=public.get_ai_customer_entitlement_admin(null,target);
 IF q->>'available'<>'7' OR jsonb_array_length(q->'skills')<>12 THEN RAISE EXCEPTION 'ENT_ADMIN_DETAIL';END IF;
 q:=public.save_ai_customer_entitlement_admin(req,target,'identity.playerBio',0,true,'pilot review');
 IF q->>'enabled'<>'true' OR q->>'revision'<>'1' OR q IS DISTINCT FROM public.save_ai_customer_entitlement_admin(req,target,'identity.playerBio',0,true,'pilot review') THEN RAISE EXCEPTION 'ENT_ADMIN_REPLAY';END IF;
 BEGIN PERFORM public.save_ai_customer_entitlement_admin(req,target,'identity.playerBio',0,true,'changed reason');RAISE EXCEPTION 'ENT_ADMIN_CONFLICT';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.playerBio',0,false,'stale request');RAISE EXCEPTION 'ENT_ADMIN_STALE';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.jersey',0,true,'blocked skill');RAISE EXCEPTION 'ENT_ADMIN_ADAPTER';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_ai_customer_entitlement_admin(gen_random_uuid(),'19600000-0000-4000-8000-000000000001','identity.playerBio',0,true,'self grant');RAISE EXCEPTION 'ENT_ADMIN_SELF';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.playerBio',1,false,'revoke pilot');
 IF q->>'revision'<>'2' OR q->>'enabled'<>'false' THEN RAISE EXCEPTION 'ENT_ADMIN_REVOKE';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.logo',0,true,'logo access review');
 IF q->>'revision'<>'1' OR q->>'enabled'<>'true' THEN RAISE EXCEPTION 'MEDIA_LOGO_ENTITLEMENT_GRANT';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'media.video',0,true,'video access review');
 IF q->>'revision'<>'1' OR q->>'enabled'<>'true' THEN RAISE EXCEPTION 'MEDIA_VIDEO_ENTITLEMENT_GRANT';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.logo',1,false,'revoke logo');
 IF q->>'revision'<>'2' OR q->>'enabled'<>'false' THEN RAISE EXCEPTION 'MEDIA_LOGO_ENTITLEMENT_REVOKE';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'media.video',1,false,'revoke video');
 IF q->>'revision'<>'2' OR q->>'enabled'<>'false' THEN RAISE EXCEPTION 'MEDIA_VIDEO_ENTITLEMENT_REVOKE';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.photo',0,true,'photo access review');
 IF q->>'revision'<>'1' OR q->>'enabled'<>'true' THEN RAISE EXCEPTION 'PHOTO_ENTITLEMENT_GRANT';END IF;
 q:=public.save_ai_customer_entitlement_admin(gen_random_uuid(),target,'identity.photo',1,false,'revoke photo');
 IF q->>'revision'<>'2' OR q->>'enabled'<>'false' THEN RAISE EXCEPTION 'PHOTO_ENTITLEMENT_REVOKE';END IF;
END $admin$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $ready$ BEGIN
 IF public.customer_ai_media_ready('19600000-0000-4000-8000-000000000002','29600000-0000-4000-8000-000000000002','media.video','39600000-0000-4000-8000-000000000001') IS DISTINCT FROM false THEN RAISE EXCEPTION 'MEDIA_READY_DEFAULT_OFF';END IF;
 IF public.customer_ai_photo_ready('19600000-0000-4000-8000-000000000002','29600000-0000-4000-8000-000000000002') IS DISTINCT FROM false THEN RAISE EXCEPTION 'PHOTO_READY_DEFAULT_OFF';END IF;
END $ready$;
RESET ROLE;
DO $audit$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.ai_entitlement_admin_audit)<>8 OR (SELECT enabled FROM gasbola_private.ai_user_access_policy WHERE singleton) OR (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19600000-0000-4000-8000-000000000002')<>7 OR EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement WHERE enabled) THEN RAISE EXCEPTION 'ENT_ADMIN_INTEGRITY';END IF;
 IF has_table_privilege('authenticated','gasbola_private.ai_entitlement_admin_audit','UPDATE') OR has_function_privilege('anon','public.save_ai_customer_entitlement_admin(uuid,uuid,text,bigint,boolean,text)','EXECUTE') THEN RAISE EXCEPTION 'ENT_ADMIN_ACL';END IF;
END $audit$;
SELECT 'CANONICAL_PLAYER_PHOTO_ACCESS_PASS' result;
ROLLBACK;
