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
SELECT gasbola_private.ai_credit_post('19400000-0000-4000-8000-000000000001','PROMOTION','79400000-0000-4000-8000-000000000009','GRANT',20);
CREATE TEMP TABLE photo_fixture(c text, consent jsonb);
INSERT INTO photo_fixture(c) SELECT jsonb_build_object('actor','19400000-0000-4000-8000-000000000001','sessionId','29400000-0000-4000-8000-000000000001','requestId','79400000-0000-4000-8000-000000000001','task','identity.photo','version','1.0.0','promptVersion','PHOTO_SELF_PORTRAIT_V1','aspect','1:1','brief',jsonb_build_object('style','SPORTS_STUDIO','background','NEUTRAL_LIGHT','lighting','SOFT_STUDIO'),'promptDigest',repeat('a',64),'manifestDigest',repeat('b',64),'reference',jsonb_build_object('role','SELF_PORTRAIT','projectId','59400000-0000-4000-8000-000000000001','assetId','69400000-0000-4000-8000-000000000001','revision',3,'mime','image/png','bytes',100,'width',320,'height',320,'digest',repeat('c',64),'sanitizedDigest',repeat('d',64),'sanitizedBytes',100),'mode','EDIT_IMAGE','model','gpt-image-2-img2img','resolution','1k','policyRevision',3,'mediaRevision',2,'estimatedIdr',120,'creditUnits',8)::text;
UPDATE photo_fixture SET consent=jsonb_build_object('provider','AIPORT','termsVersion','AIPORT_SELF_PHOTO_TRANSFER_V1','requestId','79400000-0000-4000-8000-000000000001','manifestDigest',repeat('b',64),'inputDigest',encode(sha256(convert_to(c,'UTF8')),'hex'),'confirmed',true,'selfConsent',true);
GRANT SELECT ON photo_fixture TO service_role;
SET LOCAL ROLE service_role;
DO $off$ DECLARE a uuid:='19400000-0000-4000-8000-000000000001';s uuid:='29400000-0000-4000-8000-000000000001';r uuid:='79400000-0000-4000-8000-000000000001';v record; BEGIN
 SELECT * INTO v FROM photo_fixture;
 BEGIN PERFORM public.customer_ai_photo_reserve(a,s,r,v.c,v.consent);RAISE EXCEPTION 'PHOTO_ADMISSION_DEFAULT_OFF';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $off$;
RESET ROLE;
UPDATE gasbola_private.ai_media_policy SET customer_admission_enabled=true,photo_admission_enabled=true;
SET LOCAL ROLE service_role;
DO $reserve$ DECLARE a uuid:='19400000-0000-4000-8000-000000000001';s uuid:='29400000-0000-4000-8000-000000000001';r uuid:='79400000-0000-4000-8000-000000000001';v record; BEGIN
 SELECT * INTO v FROM photo_fixture;
 BEGIN PERFORM public.customer_ai_photo_reserve(a,s,r,v.c,v.consent||'{"confirmed":false}');RAISE EXCEPTION 'PHOTO_NO_CONSENT';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF public.customer_ai_photo_reserve(a,s,r,v.c,v.consent)->>'state'<>'RESERVED' OR public.customer_ai_photo_reserve(a,s,r,v.c,v.consent)->>'replayed'<>'true' THEN RAISE EXCEPTION 'PHOTO_RESERVE';END IF;
 BEGIN PERFORM public.customer_ai_media_claim(a,s,r,encode(sha256(convert_to(v.c,'UTF8')),'hex'));RAISE EXCEPTION 'PHOTO_GENERIC_CLAIM';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $reserve$;
RESET ROLE;
UPDATE gasbola_private.creative_projects SET revision=4 WHERE id='59400000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $stale$ DECLARE v record; BEGIN SELECT * INTO v FROM photo_fixture;
 BEGIN PERFORM public.customer_ai_photo_claim('19400000-0000-4000-8000-000000000001','29400000-0000-4000-8000-000000000001','79400000-0000-4000-8000-000000000001',v.c,v.consent);RAISE EXCEPTION 'PHOTO_STALE_CLAIM';EXCEPTION WHEN serialization_failure THEN NULL;END;
END $stale$;
RESET ROLE;
UPDATE gasbola_private.creative_projects SET revision=3 WHERE id='59400000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $claim$ DECLARE a uuid:='19400000-0000-4000-8000-000000000001';s uuid:='29400000-0000-4000-8000-000000000001';r uuid:='79400000-0000-4000-8000-000000000001';v record;lease uuid:=gen_random_uuid(); BEGIN
 SELECT * INTO v FROM photo_fixture;
 IF public.customer_ai_photo_claim(a,s,r,v.c,v.consent)->>'admitted'<>'true' OR public.customer_ai_photo_claim(a,s,r,v.c,v.consent)->>'admitted'<>'false' THEN RAISE EXCEPTION 'PHOTO_CLAIM';END IF;
 PERFORM public.customer_ai_media_transition(a,r,'RECEIPT','{"providerJobId":"job_player_photo_fixture"}');
 PERFORM public.customer_ai_media_transition(a,r,'IMPORT_CLAIM',jsonb_build_object('sessionId',s,'lease',lease));
 PERFORM public.customer_ai_media_transition(a,r,'IMPORT_COMMIT',jsonb_build_object('lease',lease,'path','ai-private/'||a::text||'/'||r::text||'/'||repeat('e',64)||'.png','digest',repeat('e',64),'mime','image/png','bytes',100));
 IF public.customer_ai_media_status(a,s,r)->>'assetReady'<>'true' OR public.customer_ai_media_asset(a,s,r)->>'digest'<>repeat('e',64) OR jsonb_array_length(public.customer_ai_media_history(a,s,'identity.photo',NULL,20)->'jobs')<>1 THEN RAISE EXCEPTION 'PHOTO_ASSET_RECOVERY';END IF;
END $claim$;
RESET ROLE;
UPDATE gasbola_private.ai_user_entitlement SET enabled=false WHERE actor_id='19400000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $restricted$ BEGIN
 IF public.customer_ai_media_status('19400000-0000-4000-8000-000000000001','29400000-0000-4000-8000-000000000001','79400000-0000-4000-8000-000000000001')->>'assetReady'<>'false' THEN RAISE EXCEPTION 'PHOTO_REVOKED_ASSET';END IF;
END $restricted$;
RESET ROLE;
DO $ledger$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.ai_credit_account WHERE actor_id='19400000-0000-4000-8000-000000000001' AND available=12 AND held=0 AND spent=8) OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE actor_id='19400000-0000-4000-8000-000000000001' AND modality='MEDIA' AND kind='CAPTURE')<>1 THEN RAISE EXCEPTION 'PHOTO_CREDIT_SETTLEMENT';END IF;
END $ledger$;
SELECT 'CANONICAL_PLAYER_PHOTO_ADMISSION_PASS' result;
ROLLBACK;
