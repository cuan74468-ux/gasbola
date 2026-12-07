BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19700000-0000-4000-8000-000000000001','authenticated','authenticated','social-owner@example.invalid',false),
('19700000-0000-4000-8000-000000000002','authenticated','authenticated','social-member@example.invalid',false),
('19700000-0000-4000-8000-000000000003','authenticated','authenticated','social-other@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.profiles(user_id,display_name) VALUES('19700000-0000-4000-8000-000000000001','Social owner'),('19700000-0000-4000-8000-000000000002','Social member'),('19700000-0000-4000-8000-000000000003','Social other') ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode) VALUES('39700000-0000-4000-8000-000000000001','Social club','FUTSAL','APPROVED','REGULAR','INVITE');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MEMBER','APPROVED');
INSERT INTO public.club_players(id,club_id,membership_id,display_name,position,status) VALUES('59700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','49700000-0000-4000-8000-000000000001','Social player','FW','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE a jsonb:='{"p_request":"69700000-0000-4000-8000-000000000001","p_revision":0,"p_club":null,"p_links":[{"platform":"INSTAGRAM","url":"https://instagram.com/clubtest","visible":true},{"platform":"YOUTUBE","url":"https://youtube.com/@privatechannel","visible":false}]}';j jsonb;q jsonb;
BEGIN
 j:=public.matchday_recovery_reserve('save_canonical_social',a);j:=public.matchday_recovery_execute('save_canonical_social',a);
 IF j->>'status'<>'COMMITTED' OR public.matchday_recovery_execute('save_canonical_social',a) IS DISTINCT FROM j THEN RAISE EXCEPTION 'SOCIAL_REPLAY';END IF;
 a:=a||'{"p_request":"69700000-0000-4000-8000-000000000002","p_club":"39700000-0000-4000-8000-000000000001"}';
 j:=public.matchday_recovery_reserve('save_canonical_social',a);j:=public.matchday_recovery_execute('save_canonical_social',a);
 IF j->>'status'<>'COMMITTED' THEN RAISE EXCEPTION 'CLUB_SOCIAL_SAVE';END IF;
 q:=public.get_canonical_social();
 IF q->'own' IS DISTINCT FROM a->'p_links' OR q->'clubs'->0->'links' IS DISTINCT FROM a->'p_links' THEN RAISE EXCEPTION 'OWNER_LINKS';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_social',a||jsonb_build_object('p_request',gen_random_uuid(),'p_links','[{"platform":"INSTAGRAM","url":"https://instagram.com.evil.test/user","visible":true}]'::jsonb));RAISE EXCEPTION 'UNSAFE_URL';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000002","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ DECLARE q jsonb:=public.get_canonical_social(); BEGIN
 IF q->'own'<>'[]'::jsonb OR jsonb_array_length(q->'clubs'->0->'links')<>1 OR jsonb_array_length(q->'players'->0->'links')<>1 OR q::text LIKE '%privatechannel%' THEN RAISE EXCEPTION 'PRIVATE_LINK_LEAK';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('save_canonical_social','{"p_request":"69700000-0000-4000-8000-000000000003","p_revision":1,"p_club":"39700000-0000-4000-8000-000000000001","p_links":[]}');RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000003","session_id":"29700000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ DECLARE q jsonb:=public.get_canonical_social(); BEGIN IF q->'own'<>'[]'::jsonb OR q->'clubs'<>'[]'::jsonb OR q->'players'<>'[]'::jsonb THEN RAISE EXCEPTION 'CROSS_CLUB_LEAK';END IF;END $$;
RESET ROLE;
DO $$ BEGIN
 IF has_function_privilege('authenticated','gasbola_private.save_canonical_social(uuid,bigint,uuid,jsonb)','EXECUTE') OR has_function_privilege('anon','public.get_canonical_social()','EXECUTE') OR has_table_privilege('authenticated','gasbola_private.canonical_profile_social','SELECT') THEN RAISE EXCEPTION 'SOCIAL_ACL';END IF;
END $$;
SELECT 'CANONICAL_SOCIAL_PASS' result;
ROLLBACK;
