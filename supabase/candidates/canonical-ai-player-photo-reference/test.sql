BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES('19400000-0000-4000-8000-000000000001','authenticated','authenticated','photo-self@example.invalid',false),('19400000-0000-4000-8000-000000000002','authenticated','authenticated','photo-other@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES('29400000-0000-4000-8000-000000000001','19400000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29400000-0000-4000-8000-000000000002','19400000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.profiles(user_id,display_name) VALUES('19400000-0000-4000-8000-000000000001','Photo Self'),('19400000-0000-4000-8000-000000000002','Photo Other');
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('gasbola-creative','gasbola-creative',false,524288,ARRAY['image/png']);
INSERT INTO gasbola_private.creative_projects(id,actor_id,club_id,title,revision,document) VALUES('59400000-0000-4000-8000-000000000001','19400000-0000-4000-8000-000000000001',NULL,'Photo reference',3,'{"version":1,"width":1080,"height":1080,"ratio":"1:1","background":"#FFFFFF","demo":false,"layers":[{"id":"player-photo-reference","type":"image","name":"PHOTO_REF:SELF","src":"asset:69400000-0000-4000-8000-000000000001","x":0,"y":0,"w":1080,"h":1080,"rotation":0,"opacity":1,"visible":true,"locked":true,"color":"#FFFFFF","text":"","font":"sport","weight":700,"size":48,"align":"center"}]}');
INSERT INTO gasbola_private.creative_assets(project_id,id,retired) VALUES('59400000-0000-4000-8000-000000000001','69400000-0000-4000-8000-000000000001',false);
INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('gasbola-creative','59400000-0000-4000-8000-000000000001/69400000-0000-4000-8000-000000000001.png','19400000-0000-4000-8000-000000000001','{"size":100,"mimetype":"image/png"}');
DO $acl$ BEGIN
 IF has_function_privilege('authenticated','public.customer_ai_photo_reference(uuid,uuid,uuid,integer,uuid)','EXECUTE') OR has_function_privilege('anon','public.customer_ai_photo_quote(uuid,uuid)','EXECUTE') OR NOT has_function_privilege('service_role','public.customer_ai_photo_reference(uuid,uuid,uuid,integer,uuid)','EXECUTE') THEN RAISE EXCEPTION 'PHOTO_ACL';END IF;
END $acl$;
SET LOCAL ROLE service_role;
DO $ref$ DECLARE a uuid:='19400000-0000-4000-8000-000000000001';s uuid:='29400000-0000-4000-8000-000000000001';b uuid:='19400000-0000-4000-8000-000000000002';bs uuid:='29400000-0000-4000-8000-000000000002';p uuid:='59400000-0000-4000-8000-000000000001';x uuid:='69400000-0000-4000-8000-000000000001';q jsonb; BEGIN
 q:=public.customer_ai_photo_reference(a,s,p,3,x);
 IF q->>'actor'<>a::text OR q->>'bytes'<>'100' OR q->>'revision'<>'3' THEN RAISE EXCEPTION 'PHOTO_REFERENCE';END IF;
 BEGIN PERFORM public.customer_ai_photo_reference(b,bs,p,3,x);RAISE EXCEPTION 'PHOTO_CROSS_ACCOUNT';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_photo_reference(a,bs,p,3,x);RAISE EXCEPTION 'PHOTO_WRONG_SESSION';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_photo_reference(a,s,p,2,x);RAISE EXCEPTION 'PHOTO_STALE_REVISION';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.customer_ai_photo_reference(a,s,p,3,gen_random_uuid());RAISE EXCEPTION 'PHOTO_UNBOUND_ASSET';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_photo_quote(a,s);RAISE EXCEPTION 'PHOTO_QUOTE_DEFAULT_OFF';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $ref$;
RESET ROLE;
UPDATE gasbola_private.ai_user_access_policy SET enabled=true;
UPDATE gasbola_private.ai_credit_policy SET enabled=true;
INSERT INTO gasbola_private.ai_user_entitlement(actor_id,task_id,enabled) VALUES('19400000-0000-4000-8000-000000000001','identity.photo',true);
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.photo',8) ON CONFLICT(task_id) DO UPDATE SET units=excluded.units;
INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES('identity.photo','EDIT_IMAGE','gpt-image-2-img2img','1k',120) ON CONFLICT(task_id) DO UPDATE SET mode=excluded.mode,model_id=excluded.model_id,resolution=excluded.resolution,estimated_idr=excluded.estimated_idr;
UPDATE gasbola_private.ai_execution_policy SET enabled=true,provider_id='AIPORT_TEXT',daily_budget_idr=1000,estimated_idr_per_call=200,user_daily_calls=10,revision=3 WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET enabled=true,daily_budget_idr=500,revision=2 WHERE singleton;
SET LOCAL ROLE service_role;
DO $quote$ DECLARE q jsonb; BEGIN
 q:=public.customer_ai_photo_quote('19400000-0000-4000-8000-000000000001','29400000-0000-4000-8000-000000000001');
 IF q->>'mode'<>'EDIT_IMAGE' OR q->>'creditUnits'<>'8' OR q->>'dispatchEnabled'<>'false' THEN RAISE EXCEPTION 'PHOTO_QUOTE';END IF;
END $quote$;
RESET ROLE;
UPDATE gasbola_private.creative_assets SET retired=true WHERE project_id='59400000-0000-4000-8000-000000000001';
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19400000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $retired$ DECLARE a uuid:='19400000-0000-4000-8000-000000000001';s uuid:='29400000-0000-4000-8000-000000000001'; BEGIN
 BEGIN PERFORM public.customer_ai_photo_reference(a,s,'59400000-0000-4000-8000-000000000001',3,'69400000-0000-4000-8000-000000000001');RAISE EXCEPTION 'PHOTO_RETIRED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.customer_ai_photo_quote(a,s);RAISE EXCEPTION 'PHOTO_REVOKED';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $retired$;
RESET ROLE;
DO $no_write$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE actor_id='19400000-0000-4000-8000-000000000001') OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19400000-0000-4000-8000-000000000001') THEN RAISE EXCEPTION 'PHOTO_QUOTE_MUTATED_LEDGER';END IF;
END $no_write$;
SELECT 'CANONICAL_PLAYER_PHOTO_REFERENCE_PASS' result;
ROLLBACK;
