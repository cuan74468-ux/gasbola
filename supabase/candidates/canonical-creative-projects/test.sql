-- CI metadata fixture only; actual binary upload/download/delete must be exercised using Storage API.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('gasbola-creative','gasbola-creative',false,524288,ARRAY['image/png']);
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES('19900000-0000-4000-8000-000000000001','authenticated','authenticated','studio-owner@example.invalid',false),('19900000-0000-4000-8000-000000000002','authenticated','authenticated','studio-other@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES('29900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29900000-0000-4000-8000-000000000002','19900000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES('39900000-0000-4000-8000-000000000001','Studio fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES('49900000-0000-4000-8000-000000000001','39900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000001','OWNER','APPROVED'),('49900000-0000-4000-8000-000000000002','39900000-0000-4000-8000-000000000001','19900000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000001","session_id":"29900000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $body$
DECLARE c uuid:='39900000-0000-4000-8000-000000000001'; p uuid:='59900000-0000-4000-8000-000000000001'; a uuid:='69900000-0000-4000-8000-000000000001'; d jsonb:='{"version":1,"width":1080,"height":1350,"ratio":"4:5","background":"#123456","demo":false,"layers":[]}'; l jsonb:='{"id":"layer1","type":"image","name":"Photo","x":0,"y":0,"w":100,"h":100,"rotation":0,"opacity":1,"visible":true,"locked":false,"color":"#FFFFFF","text":"","font":"sport","weight":700,"size":48,"align":"left","src":"asset:69900000-0000-4000-8000-000000000001"}'; r jsonb;
BEGIN
 r:=public.creative_project_command(c,p,'SAVE',0,'Fixture',d,NULL);
 IF r->>'revision'<>'1' OR r->'document' IS DISTINCT FROM d OR r->>'publicationEnabled'<>'false' THEN RAISE EXCEPTION 'CREATE';END IF;
 BEGIN PERFORM public.creative_project_command(c,p,'SAVE',0,'Fixture',d,NULL);RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.creative_project_command(c,p,'SAVE',1,'Fixture',jsonb_set(d,'{demo}','true'),NULL);RAISE EXCEPTION 'DEMO_IMPORT';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.creative_project_command(c,p,'SAVE',1,'Fixture',jsonb_set(d,'{layers}',jsonb_build_array(l)),NULL);RAISE EXCEPTION 'UNRESERVED_ASSET';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.creative_project_command(c,p,'RESERVE',1,NULL,NULL,a);
 IF r->>'revision'<>'2' OR jsonb_array_length(r->'assets')<>1 THEN RAISE EXCEPTION 'RESERVE';END IF;
 BEGIN INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('gasbola-creative',p::text||'/69900000-0000-4000-8000-000000000002.png',auth.uid()::text,'{"size":100,"mimetype":"image/png"}');RAISE EXCEPTION 'UNALLOCATED_UPLOAD';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('gasbola-creative',p::text||'/'||a::text||'.png',auth.uid()::text,'{"size":100,"mimetype":"image/png"}');
 r:=public.creative_project_command(c,p,'SAVE',2,'Fixture',jsonb_set(d,'{layers}',jsonb_build_array(l)),NULL);
 IF r->>'revision'<>'3' OR jsonb_array_length(r->'document'->'layers')<>1 THEN RAISE EXCEPTION 'ASSET_SAVE';END IF;
 BEGIN PERFORM public.creative_project_command(c,p,'RETIRE',3,NULL,NULL,a);RAISE EXCEPTION 'IN_USE_RETIRED';EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;END;
 DELETE FROM storage.objects WHERE bucket_id='gasbola-creative' AND name=p::text||'/'||a::text||'.png';
 IF FOUND THEN RAISE EXCEPTION 'ACTIVE_ASSET_DELETED';END IF;
 UPDATE storage.objects SET metadata='{"size":200,"mimetype":"image/png"}' WHERE bucket_id='gasbola-creative' AND name=p::text||'/'||a::text||'.png';
 IF FOUND THEN RAISE EXCEPTION 'ASSET_OVERWRITTEN';END IF;
 BEGIN PERFORM public.creative_project_command(c,p,'DELETE',3,NULL,NULL,NULL);RAISE EXCEPTION 'PROJECT_WITH_ASSETS_DELETED';EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;END;
 IF jsonb_array_length(public.creative_project_command(c,NULL,'LIST',NULL,NULL,NULL,NULL)->'projects')<>1 THEN RAISE EXCEPTION 'LIST';END IF;
 BEGIN PERFORM count(*) FROM gasbola_private.creative_projects;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $body$;
RESET ROLE;
UPDATE public.club_memberships SET status='INACTIVE' WHERE id='49900000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000001","session_id":"29900000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $revoked$ DECLARE c uuid:='39900000-0000-4000-8000-000000000001';p uuid:='59900000-0000-4000-8000-000000000001'; BEGIN
 BEGIN PERFORM public.creative_project_command(c,p,'GET',NULL,NULL,NULL,NULL);RAISE EXCEPTION 'REVOKED_OWNER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.creative_project_command(c,p,'RESERVE',3,NULL,NULL,'69900000-0000-4000-8000-000000000002');RAISE EXCEPTION 'REVOKED_OWNER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-creative') THEN RAISE EXCEPTION 'REVOKED_OWNER_ASSET_READ';END IF;
END $revoked$;
RESET ROLE;
UPDATE public.club_memberships SET status='APPROVED' WHERE id='49900000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000002","session_id":"29900000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $body$ BEGIN
 BEGIN PERFORM public.creative_project_command('39900000-0000-4000-8000-000000000001','59900000-0000-4000-8000-000000000001','GET',NULL,NULL,NULL,NULL);RAISE EXCEPTION 'MEMBER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-creative') THEN RAISE EXCEPTION 'MEMBER_ASSET_READ';END IF;
END $body$;
SELECT set_config('request.jwt.claim.sub','19900000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19900000-0000-4000-8000-000000000001","session_id":"29900000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $body$ DECLARE c uuid:='39900000-0000-4000-8000-000000000001'; p uuid:='59900000-0000-4000-8000-000000000001'; a uuid:='69900000-0000-4000-8000-000000000001'; d jsonb:='{"version":1,"width":1080,"height":1350,"ratio":"4:5","background":"#123456","demo":false,"layers":[]}'; r jsonb;BEGIN
 r:=public.creative_project_command(c,p,'SAVE',3,'Updated',d,NULL);
 r:=public.creative_project_command(c,p,'RETIRE',4,NULL,NULL,a);
 BEGIN PERFORM public.creative_project_command(c,p,'RELEASE',5,NULL,NULL,a);RAISE EXCEPTION 'RELEASE_BEFORE_DELETE';EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;END;
 DELETE FROM storage.objects WHERE bucket_id='gasbola-creative' AND name=p::text||'/'||a::text||'.png';
 IF NOT FOUND THEN RAISE EXCEPTION 'RETIRED_ASSET_DELETE';END IF;
 r:=public.creative_project_command(c,p,'RELEASE',5,NULL,NULL,a);
 IF r->>'revision'<>'6' OR jsonb_array_length(r->'assets')<>0 THEN RAISE EXCEPTION 'RELEASE';END IF;
 r:=public.creative_project_command(c,p,'DELETE',6,NULL,NULL,NULL);
 IF r->>'deleted'<>'true' THEN RAISE EXCEPTION 'DELETE';END IF;
END $body$;
-- Actor quota spans personal and club scopes; reserved slots count even before upload.
DO $quota$
DECLARE c uuid:='39900000-0000-4000-8000-000000000001';p uuid;aid uuid;d jsonb:='{"version":1,"width":1080,"height":1350,"ratio":"4:5","background":"#123456","demo":false,"layers":[]}'; r jsonb;i integer;j integer; target uuid;
BEGIN
 FOR i IN 1..8 LOOP
  p:=('59910000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid;
  target:=CASE WHEN i%2=0 THEN c ELSE NULL END;
  r:=public.creative_project_command(target,p,'SAVE',0,'Quota fixture',d,NULL);
  IF r->>'revision'<>'1' THEN RAISE EXCEPTION 'QUOTA_CREATE';END IF;
  IF i<=3 THEN
   FOR j IN 1..8 LOOP
    aid:=('69910000-0000-4000-8000-'||lpad((i*100+j)::text,12,'0'))::uuid;
    r:=public.creative_project_command(target,p,'RESERVE',j,NULL,NULL,aid);
   END LOOP;
   IF i=1 THEN
    BEGIN PERFORM public.creative_project_command(target,p,'RESERVE',9,NULL,NULL,'69910000-0000-4000-8000-000000000999');RAISE EXCEPTION 'PROJECT_ASSET_CAP_BYPASS';EXCEPTION WHEN program_limit_exceeded THEN IF SQLERRM<>'ASSET_QUOTA' THEN RAISE;END IF;END;
   END IF;
  END IF;
 END LOOP;
 BEGIN PERFORM public.creative_project_command(NULL,'59910000-0000-4000-8000-000000000009','SAVE',0,'Ninth',d,NULL);RAISE EXCEPTION 'ACCOUNT_PROJECT_CAP_BYPASS';EXCEPTION WHEN program_limit_exceeded THEN IF SQLERRM<>'PROJECT_QUOTA' THEN RAISE;END IF;END;
 BEGIN PERFORM public.creative_project_command(c,'59910000-0000-4000-8000-000000000004','RESERVE',1,NULL,NULL,'69910000-0000-4000-8000-000000000999');RAISE EXCEPTION 'ACCOUNT_ASSET_CAP_BYPASS';EXCEPTION WHEN program_limit_exceeded THEN IF SQLERRM<>'ASSET_QUOTA' THEN RAISE;END IF;END;
 IF jsonb_array_length(public.creative_project_command(NULL,NULL,'LIST',NULL,NULL,NULL,NULL)->'projects')<>4 OR jsonb_array_length(public.creative_project_command(c,NULL,'LIST',NULL,NULL,NULL,NULL)->'projects')<>4 THEN RAISE EXCEPTION 'SCOPE_LIST';END IF;
 BEGIN PERFORM public.creative_project_command(NULL,'59910000-0000-4000-8000-000000000002','GET',NULL,NULL,NULL,NULL);RAISE EXCEPTION 'CROSS_SCOPE_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $quota$;
-- Anonymous callers cannot execute the RPC or read storage.
SET LOCAL ROLE anon;
DO $anon$ BEGIN
 BEGIN PERFORM public.creative_project_command(NULL,NULL,'LIST',NULL,NULL,NULL,NULL);RAISE EXCEPTION 'ANON_EXECUTE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-creative') THEN RAISE EXCEPTION 'ANON_STORAGE_READ';END IF;
END $anon$;
RESET ROLE;
SELECT 'CREATIVE_QUOTA_AND_ROLE_REVOCATION_PASS' AS result;
SELECT 'CREATIVE_PROJECT_ASSET_LIFECYCLE_PASS' AS result;
ROLLBACK;
