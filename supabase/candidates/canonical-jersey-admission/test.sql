-- Isolated CI only; no network or provider job.
BEGIN;
DO $off$ BEGIN
 IF (SELECT enabled FROM gasbola_private.ai_execution_policy WHERE singleton) OR (SELECT enabled FROM gasbola_private.ai_media_policy WHERE singleton) OR (SELECT enabled FROM gasbola_private.ai_credit_policy WHERE singleton) OR (SELECT version FROM gasbola_private.ai_skill_catalog WHERE task_id='identity.jersey')<>'2.0.0' THEN RAISE EXCEPTION 'JERSEY_DEFAULT_OFF'; END IF;
 IF has_function_privilege('authenticated','public.reserve_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('anon','public.reserve_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('service_role','gasbola_private.ai_media_reserve_v2(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'JERSEY_ACL';END IF;
END $off$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('gasbola-creative','gasbola-creative',false,524288,ARRAY['image/png']);
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES('19900000-0000-4000-8000-000000000001','authenticated','authenticated','studio-owner@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES('29900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000001',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19900000-0000-4000-8000-000000000001',true);
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES('39900000-0000-4000-8000-000000000001','Jersey CI fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES('49900000-0000-4000-8000-000000000001','39900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000001','OWNER','APPROVED');
INSERT INTO gasbola_private.creative_projects(id,actor_id,club_id,title,revision,document) VALUES('59900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000001','39900000-0000-4000-8000-000000000001','Jersey · Referensi CI',3,'{"demo":false,"layers":[{"type":"image","id":"jersey-CLUB_CREST","name":"JERSEY_REF:CLUB_CREST","src":"asset:69900000-0000-4000-8000-000000000001"}]}');
INSERT INTO gasbola_private.creative_assets(project_id,id) VALUES('59900000-0000-4000-8000-000000000001','69900000-0000-4000-8000-000000000001');
INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('gasbola-creative','59900000-0000-4000-8000-000000000001/69900000-0000-4000-8000-000000000001.png','19900000-0000-4000-8000-000000000001','{"size":100,"mimetype":"image/png"}');
UPDATE gasbola_private.ai_execution_policy SET provider_id='AIPORT_TEXT',daily_budget_idr=5000,estimated_idr_per_call=1000,user_daily_calls=5,revision=7 WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET daily_budget_idr=5000,revision=8 WHERE singleton;
INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES('identity.jersey','EDIT_IMAGE','gpt-image-2-img2img','1k',500);
INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES('identity.jersey',4);
SELECT gasbola_private.ai_credit_post('19900000-0000-4000-8000-000000000001','PROMOTION','79900000-0000-4000-8000-000000000001','GRANT',10);
SET LOCAL ROLE service_role;
DO $disabled$ BEGIN
 BEGIN PERFORM public.reserve_ai_media_job('19900000-0000-4000-8000-000000000001','29900000-0000-4000-8000-000000000001','79900000-0000-4000-8000-000000000002','identity.jersey','39900000-0000-4000-8000-000000000001',repeat('a',64),7,8,500,4);RAISE EXCEPTION 'LEGACY_JERSEY_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $disabled$;
RESET ROLE;
-- Enable only within this rollback-only CI transaction to verify HOLD and RELEASE.
UPDATE gasbola_private.ai_execution_policy SET enabled=true WHERE singleton;
UPDATE gasbola_private.ai_media_policy SET enabled=true WHERE singleton;
UPDATE gasbola_private.ai_credit_policy SET enabled=true WHERE singleton;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000001","session_id":"29900000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $quote$ DECLARE q jsonb; BEGIN
 q:=public.quote_ai_media_job('identity.jersey','39900000-0000-4000-8000-000000000001');
 IF q->>'version'<>'2.0.0' OR q->>'mode'<>'EDIT_IMAGE' OR q->>'creditUnits'<>'4' THEN RAISE EXCEPTION 'JERSEY_QUOTE';END IF;
END $quote$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $reserve$ DECLARE a uuid:='19900000-0000-4000-8000-000000000001';s uuid:='29900000-0000-4000-8000-000000000001';c uuid:='39900000-0000-4000-8000-000000000001';req uuid:='79900000-0000-4000-8000-000000000002';v jsonb;consent jsonb;dig text;r jsonb;
BEGIN
 v:=jsonb_build_object('actor',a,'clubId',c,'sessionId',s,'requestId',req,'task','identity.jersey','version','2.0.0','mode','EDIT_IMAGE','model','gpt-image-2-img2img','resolution','1k','aspect','16:9','brief','{"kitType":"HOME","sport":"FUTSAL","colors":"Hijau","style":"MODERN","collar":"CREW","sleeve":"SHORT"}'::jsonb,'manifestDigest',repeat('a',64),'policyRevision',7,'mediaRevision',8,'estimatedIdr',500,'creditUnits',4,'references',jsonb_build_array(jsonb_build_object('role','CLUB_CREST','projectId','59900000-0000-4000-8000-000000000001','revision',3,'assetId','69900000-0000-4000-8000-000000000001','digest',repeat('b',64),'bytes',100,'mime','image/png','width',20,'height',20,'sanitizedDigest',repeat('c',64),'sanitizedBytes',100)));
 dig:=encode(sha256(convert_to(v::text,'UTF8')),'hex');consent:=jsonb_build_object('provider','AIPORT','termsVersion','AIPORT_REFERENCE_TRANSFER_V1','requestId',req,'manifestDigest',repeat('a',64),'inputDigest',dig,'confirmed',true);
 BEGIN PERFORM public.reserve_ai_jersey_job(a,s,req,c,v::text,jsonb_set(consent,'{confirmed}','false'));RAISE EXCEPTION 'CONSENT_BYPASS';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 r:=public.reserve_ai_jersey_job(a,s,req,c,v::text,consent);
 IF r->>'state'<>'RESERVED' OR r->>'consentRecorded'<>'true' OR r->>'providerTransferEnabled'<>'false' OR public.reserve_ai_jersey_job(a,s,req,c,v::text,consent)->>'replayed'<>'true' THEN RAISE EXCEPTION 'JERSEY_RESERVATION';END IF;
 BEGIN PERFORM public.claim_ai_media_job(a,req,dig);RAISE EXCEPTION 'JERSEY_DISPATCH_BYPASS';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'JERSEY_DISPATCH_DISABLED' THEN RAISE;END IF;END;
END $reserve$;
RESET ROLE;
DO $hold$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.ai_media_jobs WHERE task_id='identity.jersey' AND jersey_admission IS NOT NULL AND skill_version='2.0.0' AND state='RESERVED')<>1 OR (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19900000-0000-4000-8000-000000000001')<>4 OR (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19900000-0000-4000-8000-000000000001')<>6 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE kind='HOLD' AND modality='MEDIA')<>1 THEN RAISE EXCEPTION 'JERSEY_HOLD';END IF;
END $hold$;
SET LOCAL ROLE authenticated;
SELECT public.cancel_my_unclaimed_ai_job('MEDIA','79900000-0000-4000-8000-000000000002');
SELECT public.cancel_my_unclaimed_ai_job('MEDIA','79900000-0000-4000-8000-000000000002');
RESET ROLE;
DO $release$ BEGIN
 IF (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19900000-0000-4000-8000-000000000001')<>0 OR (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19900000-0000-4000-8000-000000000001')<>10 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE kind='RELEASE' AND modality='MEDIA')<>1 THEN RAISE EXCEPTION 'JERSEY_RELEASE';END IF;
END $release$;
-- New request uses the same existing ledger. Default-off claim denies transfer.
SAVEPOINT jersey_claim_fixture;
DO $acl$ BEGIN
 IF (SELECT jersey_dispatch_enabled FROM gasbola_private.ai_media_policy WHERE singleton) OR has_function_privilege('authenticated','public.claim_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb)','EXECUTE') OR has_function_privilege('anon','public.claim_ai_jersey_job(uuid,uuid,uuid,uuid,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'JERSEY_CLAIM_ACL';END IF;
END $acl$;
-- Build fresh confirmed request from the test's prior cancelled row, only in CI.
CREATE TEMP TABLE jersey_claim_input ON COMMIT DROP AS SELECT actor_id,session_id,club_id,'79900000-0000-4000-8000-000000000003'::uuid request_id,jsonb_set(jersey_admission->'canonical','{requestId}','"79900000-0000-4000-8000-000000000003"')::text canonical FROM gasbola_private.ai_media_jobs WHERE request_id='79900000-0000-4000-8000-000000000002';
ALTER TABLE jersey_claim_input ADD COLUMN consent jsonb;
UPDATE jersey_claim_input SET consent=jsonb_build_object('provider','AIPORT','termsVersion','AIPORT_REFERENCE_TRANSFER_V1','requestId',request_id,'manifestDigest',canonical::jsonb->>'manifestDigest','inputDigest',encode(sha256(convert_to(canonical,'UTF8')),'hex'),'confirmed',true);
GRANT SELECT ON jersey_claim_input TO service_role;
SET LOCAL ROLE service_role;
DO $claim_off$ DECLARE x record; BEGIN
 SELECT * INTO x FROM jersey_claim_input;
 PERFORM public.reserve_ai_jersey_job(x.actor_id,x.session_id,x.request_id,x.club_id,x.canonical,x.consent);
 BEGIN PERFORM public.claim_ai_jersey_job(x.actor_id,x.session_id,x.request_id,x.club_id,x.canonical,x.consent);RAISE EXCEPTION 'JERSEY_CLAIM_OFF_BYPASS';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'JERSEY_DISPATCH_DISABLED' THEN RAISE;END IF;END;
END $claim_off$;
RESET ROLE;
UPDATE gasbola_private.ai_media_policy SET jersey_dispatch_enabled=true WHERE singleton;
UPDATE gasbola_private.creative_projects SET revision=4 WHERE id='59900000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $claim_stale$ DECLARE x record;BEGIN SELECT * INTO x FROM jersey_claim_input;BEGIN PERFORM public.claim_ai_jersey_job(x.actor_id,x.session_id,x.request_id,x.club_id,x.canonical,x.consent);RAISE EXCEPTION 'JERSEY_STALE_CLAIM_BYPASS';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'JERSEY_REFERENCE_STALE' THEN RAISE;END IF;END;END $claim_stale$;
RESET ROLE;
UPDATE gasbola_private.creative_projects SET revision=3 WHERE id='59900000-0000-4000-8000-000000000001';
SET LOCAL ROLE service_role;
DO $claim_once$ DECLARE x record;r jsonb;BEGIN
 SELECT * INTO x FROM jersey_claim_input;
 r:=public.claim_ai_jersey_job(x.actor_id,x.session_id,x.request_id,x.club_id,x.canonical,x.consent);
 IF r->>'admitted' IS DISTINCT FROM 'true' OR r->>'inputDigest' IS DISTINCT FROM x.consent->>'inputDigest' THEN RAISE EXCEPTION 'JERSEY_CLAIM';END IF;
 r:=public.claim_ai_jersey_job(x.actor_id,x.session_id,x.request_id,x.club_id,x.canonical,x.consent);
 IF r->>'admitted' IS DISTINCT FROM 'false' OR r->>'state' IS DISTINCT FROM 'SUBMITTING' THEN RAISE EXCEPTION 'JERSEY_DOUBLE_CLAIM';END IF;
 PERFORM public.transition_ai_media_job(x.actor_id,x.request_id,'UNKNOWN','{}');
END $claim_once$;
RESET ROLE;
DO $claim_hold$ BEGIN
 IF (SELECT state FROM gasbola_private.ai_media_jobs WHERE request_id='79900000-0000-4000-8000-000000000003') IS DISTINCT FROM 'UNKNOWN' OR (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19900000-0000-4000-8000-000000000001')<>4 OR (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE request_id='79900000-0000-4000-8000-000000000003' AND kind='HOLD')<>1 THEN RAISE EXCEPTION 'JERSEY_UNKNOWN_HOLD';END IF;
END $claim_hold$;
ROLLBACK TO SAVEPOINT jersey_claim_fixture;
RELEASE SAVEPOINT jersey_claim_fixture;
SELECT 'CANONICAL_JERSEY_CLAIM_PASS' result;
SELECT 'CANONICAL_JERSEY_ADMISSION_PASS' result;
ROLLBACK;
