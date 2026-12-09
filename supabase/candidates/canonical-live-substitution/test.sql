-- Synthetic PostgreSQL regression. Run only on an isolated empty migration target. All writes rolled back.
begin;
insert into auth.users(id,aud,role,email) values
('12000000-0000-4000-8000-000000000001','authenticated','authenticated','gasbola-rsvp-a@example.invalid'),
('12000000-0000-4000-8000-000000000002','authenticated','authenticated','gasbola-rsvp-b@example.invalid'),
('12000000-0000-4000-8000-000000000003','authenticated','authenticated','gasbola-rsvp-c@example.invalid');
insert into public.clubs(id,name,sport,status) values ('22000000-0000-4000-8000-000000000001','Synthetic A','FUTSAL','APPROVED'),('22000000-0000-4000-8000-000000000002','Synthetic B','FUTSAL','APPROVED');
insert into public.club_memberships(id,club_id,user_id,role,status) values
('32000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001','OWNER','APPROVED'),
('32000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
('32000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000003','OWNER','APPROVED');
insert into public.club_players(id,club_id,membership_id,display_name,position) values
('42000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','32000000-0000-4000-8000-000000000001','Synthetic Owner','GK'),
('42000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','32000000-0000-4000-8000-000000000002','Synthetic Member','FW'),
('42000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000001',null,'Synthetic Manual','FW'),
('42000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000002','32000000-0000-4000-8000-000000000003','Synthetic B','FW');
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,goalkeeper_capacity,waitlist_enabled,status) values
('52000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Synthetic venue',2,1,true,'OPEN'),
('52000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000002','TRAINING',now()+interval '1 day','Synthetic venue',2,1,true,'OPEN'),
('52000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000001','INTERNAL_MATCH',now()+interval '1 day','Synthetic venue',2,1,false,'CLOSED'),
('52000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Synthetic venue',2,1,false,'OPEN');
-- Three-team tournament verifies changed fixture eligibility and preserves participant IDs.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=20,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000004';
insert into public.club_players(id,club_id,display_name,position) values
('43000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Extra A','GK'),
('43000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','Extra B','GK'),
('43000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000001','Extra C','FW');
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';

insert into auth.sessions(id,user_id,not_after) values ('92000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001',now()+interval '1 hour'),('92000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000002',now()+interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f1 uuid;f2 uuid;f3 uuid; h uuid;away_player uuid;team uuid;incoming uuid;args jsonb;sub uuid:=gen_random_uuid();receipt jsonb;played uuid[];
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',3,'p_duration',20,'p_count',3,'p_format','TROFEO','p_legs',1);
 perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
 if public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'COMMITTED' then raise exception 'POLICY_PLAN_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 if public.matchday_recovery_execute('generate_club_competition',args)->>'status'<>'COMMITTED' then raise exception 'POLICY_DRAW_FAILED';end if;
 select id into f1 from public.match_fixtures where competition_id=z order by starts_at,fixture_number limit 1;
 select id into f2 from public.match_fixtures where competition_id=z order by starts_at,fixture_number offset 1 limit 1;
 select id into f3 from public.match_fixtures where competition_id=z order by starts_at,fixture_number offset 2 limit 1;
 select t.id into team from public.competition_teams t join public.match_fixtures a1 on a1.id=f1 and t.id in(a1.home_team_id,a1.away_team_id) join public.match_fixtures a2 on a2.id=f2 and t.id in(a2.home_team_id,a2.away_team_id);
 select cp.id into h from public.competition_participants cp where cp.competition_id=z and cp.team_id=team limit 1;
 select cp.id into away_player from public.competition_participants cp join public.match_fixtures mf on mf.id=f1 and cp.team_id in(mf.home_team_id,mf.away_team_id) where cp.competition_id=z and cp.team_id<>team limit 1;

 select cp.id into incoming from public.competition_participants cp where cp.competition_id=z and cp.team_id=team and cp.id<>h limit 1;
 if incoming is null then raise exception 'TEST_POOL_MISSING';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',sub,'p_kind','SUBSTITUTION','p_participant',h,'p_assist',incoming,'p_minute',2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'PRE_KICKOFF_ACCEPTED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','START');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'START_FAILED';end if;
 -- A player with a recorded goal is already known to be playing in this sequence.
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','GOAL','p_participant',h,'p_minute',1);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'INITIAL_GOAL_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','SUBSTITUTION','p_participant',incoming,'p_assist',h,'p_minute',2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'ALREADY_PLAYING_INCOMING_ACCEPTED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',sub,'p_kind','SUBSTITUTION','p_participant',h,'p_assist',away_player,'p_minute',2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'CROSS_TEAM_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_assist',incoming);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);receipt:=public.matchday_recovery_execute('manage_club_matchday',args);
 if receipt->>'status'<>'COMMITTED' or public.matchday_recovery_execute('manage_club_matchday',args) is distinct from receipt then raise exception 'SUB_SAVE_REPLAY_FAILED %',receipt;end if;
 if not exists(select 1 from public.match_events where id=sub and incoming_participant_id=incoming and assist_participant_id is null and minute=2) or not exists(select 1 from public.match_fixtures where id=f1 and home_score+away_score=1) then raise exception 'SUB_SCORE_OR_ACTOR_WRONG';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_event',gen_random_uuid(),'p_kind','GOAL','p_assist',null,'p_minute',3);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'OUT_PLAYER_GOAL_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_participant',incoming);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'INCOMING_GOAL_FAILED';end if;
 -- Refuse repeated exit, allow recorded reentry, preserve both players' goals.
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','SUBSTITUTION','p_participant',h,'p_assist',incoming,'p_minute',4);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'REPEATED_EXIT_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_participant',incoming,'p_assist',h);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'RECORDED_REENTRY_FAILED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_event',gen_random_uuid(),'p_kind','GOAL','p_participant',h,'p_assist',null,'p_minute',5);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'REENTRY_GOAL_FAILED';end if;
 -- A card alone must not create a played appearance for a reserve.
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','YELLOW_CARD','p_participant',away_player,'p_minute',6);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'BENCH_CARD_FAILED';end if;
 select array_agg(participant_id) into played from public.fixture_participants where fixture_id=f1 and participant_id<>away_player;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','FINISH','p_played',to_jsonb(array_remove(played,h)),'p_keepers','[]'::jsonb);
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'FAILED' then raise exception 'OUTGOING_HISTORY_LOST';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_played',to_jsonb(played));
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'COMMITTED' then raise exception 'SUB_FINISH_FAILED';end if;
 if not exists(select 1 from public.match_fixtures where id=f1 and home_score+away_score=3) or (select count(*) from public.fixture_participants fp where fp.fixture_id=f1 and fp.participant_id in(h,incoming) and fp.played)<>2 then raise exception 'SUB_FINAL_HISTORY_WRONG';end if;
 if not exists(select 1 from public.fixture_participants fp where fp.fixture_id=f1 and fp.participant_id=away_player and not fp.played) or not exists(select 1 from public.match_events me where me.fixture_id=f1 and me.participant_id=away_player and me.event_type='YELLOW_CARD' and me.voided_at is null) then raise exception 'BENCH_CARD_APPEARANCE_WRONG';end if;
end $$;
reset role;
select 'CANONICAL_LIVE_SUBSTITUTION_PASS';
rollback;
