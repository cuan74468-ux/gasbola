BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19500000-0000-4000-8000-000000000001','authenticated','authenticated','console-admin@example.invalid',false),
('19500000-0000-4000-8000-000000000002','authenticated','authenticated','console-member@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29500000-0000-4000-8000-000000000001','19500000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29500000-0000-4000-8000-000000000002','19500000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO gasbola_private.platform_admins(user_id,active) VALUES('19500000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000001","session_id":"29500000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE id uuid:=gen_random_uuid();req uuid:=gen_random_uuid();r jsonb;BEGIN
 IF public.get_platform_control('overview')->>'contract'<>'GASBOLA_PLATFORM_CONTROL_V1' THEN RAISE EXCEPTION 'OVERVIEW';END IF;
 PERFORM public.get_platform_control('clubs');PERFORM public.get_platform_control('accounts');PERFORM public.get_platform_control('audit');
 r:=public.save_platform_content('SAVE',id,req,-1,'FAQ','Uji konten','Isi');
 IF r->>'revision'<>'0' OR public.save_platform_content('SAVE',id,req,-1,'FAQ','Uji konten','Isi') IS DISTINCT FROM r THEN RAISE EXCEPTION 'REPLAY';END IF;
 BEGIN PERFORM public.save_platform_content('SAVE',id,req,-1,'FAQ','Lain','Isi');RAISE EXCEPTION 'REQUEST_CONFLICT_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.save_platform_content('SAVE',id,gen_random_uuid(),0,'FAQ','Uji revisi','Isi baru');
 IF r->>'revision'<>'1' THEN RAISE EXCEPTION 'REVISION';END IF;
 BEGIN PERFORM public.save_platform_content('SAVE',id,gen_random_uuid(),0,'FAQ','Stale','Isi');RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 r:=public.save_platform_content('ARCHIVE',id,gen_random_uuid(),1,'FAQ','Uji revisi','Isi baru');
 IF r->>'status'<>'ARCHIVED' THEN RAISE EXCEPTION 'ARCHIVE';END IF;
 r:=public.save_platform_content('RESTORE',id,gen_random_uuid(),2,'FAQ','Uji revisi','Isi baru');
 IF r->>'status'<>'DRAFT' OR NOT(public.get_platform_control('content')->'rows' @> jsonb_build_array(jsonb_build_object('id',id,'title','Uji revisi','revision',3))) THEN RAISE EXCEPTION 'READBACK';END IF;
 -- Publishing copies a revision; subsequent drafts must not leak into the public projection.
 r:=public.save_platform_content('PUBLISH',id,gen_random_uuid(),3,'FAQ','Uji revisi','Isi baru');
 IF r->>'revision'<>'4' OR NOT EXISTS(SELECT 1 FROM public.platform_content_publications p WHERE p.id= (r->>'id')::uuid AND p.title='Uji revisi' AND p.revision=4) THEN RAISE EXCEPTION 'PUBLISH';END IF;
 r:=public.save_platform_content('SAVE',id,gen_random_uuid(),4,'FAQ','Draf privat','Jangan terbit');
 IF EXISTS(SELECT 1 FROM public.platform_content_publications p WHERE p.title='Draf privat') THEN RAISE EXCEPTION 'DRAFT_LEAK';END IF;
 r:=public.save_platform_content('UNPUBLISH',id,gen_random_uuid(),5,'FAQ','Draf privat','Jangan terbit');
 IF EXISTS(SELECT 1 FROM public.platform_content_publications p WHERE p.id=(r->>'id')::uuid) THEN RAISE EXCEPTION 'UNPUBLISH';END IF;
 IF NOT(public.get_platform_control('audit')->'rows' @> '[{"operation":"CONTENT_UNPUBLISH","source":"CMS"}]'::jsonb) THEN RAISE EXCEPTION 'CMS_AUDIT';END IF;
 r:=public.save_platform_content('PUBLISH',id,gen_random_uuid(),6,'FAQ','Draf privat','Jangan terbit');
 r:=public.save_platform_content('SAVE',id,gen_random_uuid(),7,'FAQ','Draf rahasia berikutnya','Tidak publik');
 BEGIN PERFORM public.get_platform_control('accounts',0,21);RAISE EXCEPTION 'LIMIT_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM count(*) FROM gasbola_private.platform_content_drafts;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000002","session_id":"29500000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_platform_control('accounts');RAISE EXCEPTION 'MEMBER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_platform_content('SAVE',gen_random_uuid(),gen_random_uuid(),-1,'FAQ','Uji','');RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.platform_content_publications WHERE title='Draf privat' AND revision=7) OR EXISTS(SELECT 1 FROM public.platform_content_publications WHERE title='Draf rahasia berikutnya') THEN RAISE EXCEPTION 'PUBLIC_PROJECTION_ISOLATION';END IF;
 BEGIN PERFORM count(*) FROM gasbola_private.platform_content_drafts;RAISE EXCEPTION 'ANON_DRAFT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN DELETE FROM public.platform_content_publications;RAISE EXCEPTION 'ANON_PUBLISH_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
UPDATE gasbola_private.platform_admins SET active=false WHERE user_id='19500000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19500000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19500000-0000-4000-8000-000000000001","session_id":"29500000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ BEGIN BEGIN PERFORM public.get_platform_control('overview');RAISE EXCEPTION 'REVOKED_ADMIN';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
DO $$ BEGIN IF has_function_privilege('anon','public.get_platform_control(text,integer,integer)','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.platform_content_drafts','SELECT') OR (SELECT count(*) FROM gasbola_private.platform_content_audit)<>9 THEN RAISE EXCEPTION 'ACL_OR_AUDIT';END IF;END $$;
ROLLBACK;
SELECT 'PLATFORM_CONSOLE_CRUD_AND_ACL_PASS';
