-- NEW | Run only in an empty isolated database, all migrations applied.
-- Deliberately loosen policies inside a rolled-back transaction to prove the guard.
-- Never execute against production.
BEGIN;
DO $seed$
DECLARE side text; c uuid; u uuid; s uuid; a uuid; e uuid; z uuid; f uuid;
 t1 uuid; t2 uuid; p1 uuid; p2 uuid; p3 uuid; q1 uuid; q2 uuid; q3 uuid; m uuid;
 d date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
BEGIN
 IF EXISTS (SELECT 1 FROM public.clubs) OR EXISTS (SELECT 1 FROM auth.users) THEN
   RAISE EXCEPTION 'TEST_TARGET_NOT_EMPTY';
 END IF;
 FOREACH side IN ARRAY ARRAY['A','B'] LOOP
   c:=md5('rls-club-'||side)::uuid; u:=md5('rls-owner-'||side)::uuid;
   s:=md5('rls-season-'||side)::uuid; a:=md5('rls-agenda-'||side)::uuid;
   e:=md5('rls-external-'||side)::uuid; z:=md5('rls-comp-'||side)::uuid;
   f:=md5('rls-fixture-'||side)::uuid; m:=md5('rls-membership-'||side)::uuid;
   t1:=md5('rls-team1-'||side)::uuid; t2:=md5('rls-team2-'||side)::uuid;
   p1:=md5('rls-player1-'||side)::uuid; p2:=md5('rls-player2-'||side)::uuid; p3:=md5('rls-player3-'||side)::uuid;
   q1:=md5('rls-participant1-'||side)::uuid; q2:=md5('rls-participant2-'||side)::uuid; q3:=md5('rls-participant3-'||side)::uuid;
   INSERT INTO auth.users(id,aud,role,email) VALUES(u,'authenticated','authenticated','rls-owner-'||lower(side)||'@example.invalid');
   INSERT INTO public.clubs(id,name,sport,status) VALUES(c,'RLS synthetic '||side,'FUTSAL','APPROVED');
   INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES(m,c,u,'OWNER','APPROVED');
   INSERT INTO public.club_players(id,club_id,membership_id,display_name,position) VALUES(p1,c,m,'Synthetic owner','FW'),(p2,c,NULL,'Synthetic keeper','GK'),(p3,c,NULL,'Synthetic reserve','FW');
   INSERT INTO public.club_seasons(id,club_id,name,starts_on,ends_on,capacity) VALUES(s,c,'Synthetic season',d,d+7,10);
   INSERT INTO public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status,opponent_name,external_players_per_team)
     VALUES(a,c,'INTERNAL_MATCH',now()+interval '1 day','Synthetic arena',10,'OPEN',NULL,NULL),
           (e,c,'EXTERNAL_MATCH',now()-interval '1 day','Synthetic arena',10,'CLOSED','Synthetic opponent',5);
   INSERT INTO public.season_entries(club_id,season_id,player_id,position,entry_order) VALUES(c,s,p1,'FW',1);
   INSERT INTO public.agenda_attendance(club_id,agenda_id,player_id,status,position) VALUES(c,a,p1,'PRESENT','FW');
   INSERT INTO public.club_competitions(id,club_id,agenda_id,name,format,duration_minutes,venue,players_per_team,fixture_sequence) VALUES(z,c,a,'Synthetic match','FRIENDLY',20,'Synthetic arena',5,1);
   INSERT INTO public.competition_teams(id,club_id,competition_id,label,color,team_slot) VALUES(t1,c,z,'Red','#ff0000',1),(t2,c,z,'Blue','#0000ff',2);
   INSERT INTO public.competition_participants(id,club_id,competition_id,team_id,player_id,display_name,position,is_replacement)
     VALUES(q1,c,z,t1,p1,'Synthetic owner','FW',false),(q2,c,z,t2,p2,'Synthetic keeper','GK',false),(q3,c,z,t1,p3,'Synthetic reserve','FW',true);
   INSERT INTO public.match_fixtures(id,club_id,competition_id,home_team_id,away_team_id,starts_at,fixture_number,status,home_score,away_score,finalized_at)
     VALUES(f,c,z,t1,t2,now()-interval '1 day',1,'FINISHED',1,0,now());
   INSERT INTO public.fixture_participants(club_id,competition_id,fixture_id,participant_id,played) VALUES(c,z,f,q3,true),(c,z,f,q2,true);
   INSERT INTO public.match_events(club_id,competition_id,fixture_id,participant_id,event_type,event_order) VALUES(c,z,f,q3,'GOAL',1);
   INSERT INTO public.fixture_replacements(club_id,competition_id,fixture_id,original_participant_id,replacement_participant_id) VALUES(c,z,f,q1,q3);
   INSERT INTO public.competition_session_motm(club_id,competition_id,session_date,participant_id) VALUES(c,z,(now() AT TIME ZONE 'Asia/Jakarta')::date-1,q3);
   INSERT INTO public.formation_drafts(club_id,season_id,team_slot,points) VALUES(c,s,1,'[{"x":50,"y":90},{"x":25,"y":65},{"x":75,"y":65},{"x":25,"y":30},{"x":75,"y":30}]');
   INSERT INTO public.external_match_results(club_id,agenda_id,score_for,score_against) VALUES(c,e,0,0);
   INSERT INTO public.external_match_players(club_id,agenda_id,identity_id,player_id,display_name,player_position,goals,assists,saves,own_goals)
     VALUES(c,e,p1,p1,'Synthetic owner','FW',0,0,0,0);
 END LOOP;
 FOREACH side IN ARRAY ARRAY['APPROVED','PENDING','INACTIVE','REJECTED','MATCH_ADMIN','TREASURER','OUTSIDER'] LOOP
   u:=md5('rls-user-'||side)::uuid;
   INSERT INTO auth.users(id,aud,role,email) VALUES(u,'authenticated','authenticated','rls-'||lower(side)||'@example.invalid');
   IF side<>'OUTSIDER' THEN
     INSERT INTO public.club_memberships(club_id,user_id,role,status)
     VALUES(md5('rls-club-A')::uuid,u,CASE WHEN side IN ('MATCH_ADMIN','TREASURER') THEN side ELSE 'MEMBER' END,
       CASE WHEN side IN ('MATCH_ADMIN','TREASURER') THEN 'APPROVED' ELSE side END);
   END IF;
 END LOOP;
END;
$seed$;

DO $preflight$
DECLARE t text; side text; n bigint;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   FOREACH side IN ARRAY ARRAY['A','B'] LOOP
     EXECUTE format('SELECT count(*) FROM public.%I WHERE club_id=$1',t) INTO n USING md5('rls-club-'||side)::uuid;
     IF n=0 THEN RAISE EXCEPTION 'EMPTY_FIXTURE % %',t,side; END IF;
   END LOOP;
   IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename=t AND permissive='RESTRICTIVE' AND cmd='SELECT'
      AND ((policyname='gb_sporting_approved_member_guard' AND roles=ARRAY['authenticated'::name]) OR (policyname='gb_sporting_anon_deny' AND roles=ARRAY['anon'::name])))<>2
   THEN RAISE EXCEPTION 'MISSING_GUARD %',t; END IF;
   IF has_table_privilege('anon',format('public.%I',t),'SELECT') THEN RAISE EXCEPTION 'ANON_GRANT %',t; END IF;
 END LOOP;
END;
$preflight$;

-- Two phases: original policy and deliberately opened clubs.
-- Transaction-scoped test helper is SECURITY INVOKER; the actual reader's role and JWT are used.
CREATE FUNCTION gasbola_private.zz_test_assert_sporting_scope()
RETURNS void LANGUAGE plpgsql SECURITY INVOKER AS $auth$
DECLARE t text; actor text; own text; side text; uid uuid; n bigint;
BEGIN
 FOREACH actor IN ARRAY ARRAY['owner-A','owner-B','user-APPROVED','user-PENDING','user-INACTIVE','user-REJECTED','user-MATCH_ADMIN','user-TREASURER','user-OUTSIDER','anonymous-auth','missing-uid'] LOOP
   own:=CASE WHEN actor IN ('owner-A','user-APPROVED','user-MATCH_ADMIN','user-TREASURER') THEN 'A' WHEN actor='owner-B' THEN 'B' ELSE NULL END;
   uid:=CASE WHEN actor='missing-uid' THEN NULL WHEN actor='anonymous-auth' THEN md5('rls-owner-A')::uuid ELSE md5('rls-'||actor)::uuid END;
   PERFORM set_config('request.jwt.claim.sub',coalesce(uid::text,''),true);
   PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated','is_anonymous',actor='anonymous-auth')::text,true);
   FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
     FOREACH side IN ARRAY ARRAY['A','B'] LOOP
       EXECUTE format('SELECT count(*) FROM public.%I WHERE club_id=$1',t) INTO n USING md5('rls-club-'||side)::uuid;
       IF (own=side AND n=0) OR (own IS DISTINCT FROM side AND n<>0) THEN
         RAISE EXCEPTION 'TENANT_GUARD_FAIL actor=% table=% club=% rows=%',actor,t,side,n;
       END IF;
     END LOOP;
     IF own IS NULL THEN EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
     ELSE EXECUTE format('SELECT count(*) FROM public.%I WHERE club_id<>$1',t) INTO n USING md5('rls-club-'||own)::uuid; END IF;
     IF n<>0 THEN RAISE EXCEPTION 'UNSCOPED_READ_FAIL % %',actor,t; END IF;
   END LOOP;
   RAISE NOTICE 'PASS authenticated %',actor;
 END LOOP;
END;
$auth$;
REVOKE ALL ON FUNCTION gasbola_private.zz_test_assert_sporting_scope() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.zz_test_assert_sporting_scope() TO authenticated;
-- Helper exists only inside the rolled-back test transaction.
SET LOCAL ROLE authenticated;
SELECT gasbola_private.zz_test_assert_sporting_scope();
RESET ROLE;

CREATE POLICY zz_temp_open_clubs ON public.clubs FOR SELECT TO authenticated USING (true);
SAVEPOINT negative_authenticated;
DO $drop_guard$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('DROP POLICY gb_sporting_approved_member_guard ON public.%I',t);
 END LOOP;
END;
$drop_guard$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',md5('rls-owner-B')::uuid::text,true);
SELECT set_config('request.jwt.claims',jsonb_build_object('sub',md5('rls-owner-B')::uuid,'role','authenticated','is_anonymous',false)::text,true);
DO $negative$
DECLARE t text; n bigint;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('SELECT count(*) FROM public.%I WHERE club_id=$1',t) INTO n USING md5('rls-club-A')::uuid;
   IF n=0 THEN RAISE EXCEPTION 'NEGATIVE_CONTROL_NOT_SENSITIVE %',t; END IF;
 END LOOP;
 RAISE NOTICE 'PASS negative control: removed guard exposes synthetic club A to B';
END;
$negative$;
RESET ROLE;
ROLLBACK TO SAVEPOINT negative_authenticated;
SET LOCAL ROLE authenticated;
SELECT gasbola_private.zz_test_assert_sporting_scope();
RESET ROLE;

-- Test anon defense independently: original ACL and no permissive policy already deny.
-- Introduce BOTH an anon grant and a permissive policy only in this transaction.
DO $anon_setup$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('GRANT SELECT ON public.%I TO anon',t);
   EXECUTE format('CREATE POLICY zz_temp_anon_allow ON public.%I FOR SELECT TO anon USING (true)',t);
 END LOOP;
END;
$anon_setup$;
SAVEPOINT negative_anon;
DO $drop_anon$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('DROP POLICY gb_sporting_anon_deny ON public.%I',t);
 END LOOP;
END;
$drop_anon$;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{"role":"anon"}',true);
DO $anon_negative$
DECLARE t text; n bigint;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
   IF n=0 THEN RAISE EXCEPTION 'ANON_NEGATIVE_NOT_SENSITIVE %',t; END IF;
 END LOOP;
END;
$anon_negative$;
RESET ROLE;
ROLLBACK TO SAVEPOINT negative_anon;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
SELECT set_config('request.jwt.claims','{"role":"anon"}',true);
DO $anon_test$
DECLARE t text; n bigint;
BEGIN
 FOREACH t IN ARRAY ARRAY['club_seasons','club_agendas','season_entries','agenda_attendance','club_competitions','competition_teams','competition_participants','match_fixtures','fixture_participants','match_events','formation_drafts','external_match_results','fixture_replacements','competition_session_motm','external_match_players'] LOOP
   EXECUTE format('SELECT count(*) FROM public.%I',t) INTO n;
   IF n<>0 THEN RAISE EXCEPTION 'ANON_READ_FAIL %',t; END IF;
 END LOOP;
 RAISE NOTICE 'PASS anon: 0 rows on 15 tables despite temporary allow policy and grant';
END;
$anon_test$;
RESET ROLE;
ROLLBACK;
SELECT 'SPORTING_MEMBER_READ_GUARD_PASS' AS result;
