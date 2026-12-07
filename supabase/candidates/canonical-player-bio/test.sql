BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19600000-0000-4000-8000-000000000001','authenticated','authenticated','bio-owner@example.invalid',false),
('19600000-0000-4000-8000-000000000002','authenticated','authenticated','bio-other@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29600000-0000-4000-8000-000000000001','19600000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29600000-0000-4000-8000-000000000002','19600000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.profiles(user_id,display_name) VALUES('19600000-0000-4000-8000-000000000001','Bio owner'),('19600000-0000-4000-8000-000000000002','Other player') ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000001","session_id":"29600000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE a jsonb:='{"p_request":"69600000-0000-4000-8000-000000000001","p_revision":0,"p_bio":{"age":23,"heightCm":175,"foot":"RIGHT","playingStyle":"Playmaker","bio":"Suka sepak bola."}}';j jsonb;
BEGIN
 IF public.get_canonical_player_bio()->'bio' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'BIO_NOT_EMPTY';END IF;
 j:=public.matchday_recovery_reserve('save_canonical_player_bio',a);
 IF j->>'status'<>'PENDING' THEN RAISE EXCEPTION 'BIO_RESERVE';END IF;
 j:=public.matchday_recovery_execute('save_canonical_player_bio',a);
 IF j->>'status'<>'COMMITTED' OR public.matchday_recovery_execute('save_canonical_player_bio',a) IS DISTINCT FROM j THEN RAISE EXCEPTION 'BIO_REPLAY';END IF;
 IF public.get_canonical_player_bio()->'bio' IS DISTINCT FROM a->'p_bio' THEN RAISE EXCEPTION 'BIO_READ';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_player_bio',a||jsonb_build_object('p_request',gen_random_uuid(),'p_user','19600000-0000-4000-8000-000000000002'));RAISE EXCEPTION 'TARGET_OVERRIDE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_player_bio',a||jsonb_build_object('p_request',gen_random_uuid(),'p_bio',(a->'p_bio')||'{"age":12}'));RAISE EXCEPTION 'INVALID_AGE';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 j:=public.matchday_recovery_reserve('save_canonical_player_bio',a||jsonb_build_object('p_request','69600000-0000-4000-8000-000000000002'));
 j:=public.matchday_recovery_execute('save_canonical_player_bio',a||jsonb_build_object('p_request','69600000-0000-4000-8000-000000000002'));
 IF j->>'status'<>'FAILED' THEN RAISE EXCEPTION 'STALE_ACCEPTED';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19600000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19600000-0000-4000-8000-000000000002","session_id":"29600000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 IF public.get_canonical_player_bio()->'bio' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'CROSS_ACCOUNT_BIO_LEAK';END IF;
 BEGIN PERFORM 1 FROM gasbola_private.canonical_player_bio;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.canonical_player_bio)<>1 OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id='19600000-0000-4000-8000-000000000001' AND revision=1) OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id='19600000-0000-4000-8000-000000000002' AND revision=0) THEN RAISE EXCEPTION 'BIO_DATA_INTEGRITY';END IF;
 IF has_function_privilege('authenticated','gasbola_private.save_canonical_player_bio(uuid,bigint,jsonb)','EXECUTE') OR has_function_privilege('anon','public.get_canonical_player_bio()','EXECUTE') THEN RAISE EXCEPTION 'BIO_ACL';END IF;
END $$;
SELECT 'CANONICAL_PLAYER_BIO_PASS' result;
ROLLBACK;
