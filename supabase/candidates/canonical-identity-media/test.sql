BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19600000-0000-4000-8000-000000000001','authenticated','authenticated','media-owner@example.invalid',false),('19600000-0000-4000-8000-000000000002','authenticated','authenticated','media-member@example.invalid',false),('19600000-0000-4000-8000-000000000003','authenticated','authenticated','media-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000002',now()+interval '1 hour'),('29600000-0000-4000-8000-000000000003','19600000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39600000-0000-4000-8000-000000000001','Media test','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49600000-0000-4000-8000-000000000001','39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001','OWNER','APPROVED'),('49600000-0000-4000-8000-000000000002','39600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
-- Synthetic JPEG envelope tests byte boundaries, not image decoding.
DO $$ DECLARE b text:=encode(decode('ffd8'||repeat('ab',20)||'ffd9','hex'),'base64');r jsonb; BEGIN
 IF public.get_identity_media('PROFILE',NULL)->>'revision'<>'0' THEN RAISE EXCEPTION 'INITIAL_REVISION';END IF;
 r:=public.save_identity_media('PROFILE',NULL,0,b);
 IF r->>'jpeg'<>b OR r->>'revision'<>'1' THEN RAISE EXCEPTION 'PROFILE_SAVE';END IF;
 r:=public.save_identity_media('CLUB','39600000-0000-4000-8000-000000000001',0,b);
 IF r->>'revision'<>'1' OR public.get_identity_media('CLUB','39600000-0000-4000-8000-000000000001')->>'jpeg'<>b THEN RAISE EXCEPTION 'CLUB_SAVE';END IF;
 BEGIN PERFORM public.save_identity_media('CLUB','39600000-0000-4000-8000-000000000001',0,NULL);RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.save_identity_media('PROFILE',NULL,1,'invalid');RAISE EXCEPTION 'BAD_IMAGE_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.get_identity_media('PROFILE','19600000-0000-4000-8000-000000000002');RAISE EXCEPTION 'PROFILE_TARGET_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.save_identity_media('PROFILE',NULL,1,NULL);
 IF r->>'revision'<>'2' OR r->>'jpeg' IS NOT NULL OR public.get_identity_media('PROFILE',NULL)->>'revision'<>'2' THEN RAISE EXCEPTION 'TOMBSTONE';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 IF public.get_identity_media('CLUB','39600000-0000-4000-8000-000000000001')->>'revision'<>'1' THEN RAISE EXCEPTION 'MEMBER_READ';END IF;
 IF public.get_identity_media('PROFILE',NULL)->>'revision'<>'0' THEN RAISE EXCEPTION 'PROFILE_ISOLATION';END IF;
 BEGIN PERFORM public.save_identity_media('CLUB','39600000-0000-4000-8000-000000000001',1,NULL);RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM count(*) FROM gasbola_private.identity_media_slots;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000003","session_id":"29600000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_identity_media('CLUB','39600000-0000-4000-8000-000000000001');RAISE EXCEPTION 'OUTSIDE_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_identity_media('CLUB','39600000-0000-4000-8000-000000000001',1,NULL);RAISE EXCEPTION 'OUTSIDE_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_identity_media('PROFILE',NULL);RAISE EXCEPTION 'ANON_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
ROLLBACK;
