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
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; home_team uuid; away_team uuid; h uuid; h2 uuid; aw uuid; aw2 uuid; args jsonb; lineup jsonb; response jsonb; lock_at timestamptz; goal_id uuid:=gen_random_uuid(); sub_id uuid:=gen_random_uuid(); red_id uuid:=gen_random_uuid(); 
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',3,'p_duration',20,'p_count',3,'p_format','TROFEO','p_legs',1);
 perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
 if public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'COMMITTED' then raise exception 'PLAN_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 if public.matchday_recovery_execute('generate_club_competition',args)->>'status'<>'COMMITTED' then raise exception 'DRAW_FAILED';end if;
 select id,home_team_id,away_team_id into f,home_team,away_team from public.match_fixtures where competition_id=z order by starts_at,fixture_number limit 1;
 select id into h from public.competition_participants where competition_id=z and team_id=home_team order by id limit 1;
 select id into h2 from public.competition_participants where competition_id=z and team_id=home_team and id<>h order by id limit 1;
 select id into aw from public.competition_participants where competition_id=z and team_id=away_team order by id limit 1;
 select id into aw2 from public.competition_participants where competition_id=z and team_id=away_team and id<>aw order by id limit 1;
 if h2 is null or aw2 is null then raise exception 'STARTER_TEST_POOL_MISSING';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',(select revision from public.club_competitions where id=z),'p_action','DISCIPLINE_POLICY','p_teams',jsonb_build_array(jsonb_build_object('policy','{"secondYellow":true,"redBan":1,"yellowLimit":3,"yellowBan":1}'::jsonb)),'p_reason','Configure card rules');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'COMMITTED' then raise exception 'POLICY_FAILED';end if;
 lineup:=jsonb_build_object('size',1,'home',jsonb_build_array(h),'away',jsonb_build_array(aw),'limit',1,'reentry',true,'dismissalReplacement',true);
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',(select revision from public.club_competitions where id=z),'p_action','FIXTURE_STARTERS','p_teams',jsonb_build_array(jsonb_build_object('fixture',f,'lineup',lineup||jsonb_build_object('away',jsonb_build_array(h2)))),'p_reason','Set starting lineup');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'FAILED' then raise exception 'CROSS_TEAM_STARTER_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_teams',jsonb_build_array(jsonb_build_object('fixture',f,'lineup',lineup)));
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);response:=public.matchday_recovery_execute('edit_club_competition_teams',args);
 if response->>'status'<>'COMMITTED' or public.matchday_recovery_execute('edit_club_competition_teams',args) is distinct from response then raise exception 'STARTER_SAVE_REPLAY_FAILED %',response;end if;
 if not exists(select 1 from public.match_fixtures where id=f and starting_lineup=lineup and lineup_locked_at is null) then raise exception 'STARTER_SAVE_WRONG';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.club_competitions where id=z),'p_teams',jsonb_build_array(jsonb_build_object('fixture',f,'lineup',null)));
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);response:=public.matchday_recovery_execute('edit_club_competition_teams',args);
 if response->>'status'<>'COMMITTED' or public.matchday_recovery_execute('edit_club_competition_teams',args) is distinct from response or not exists(select 1 from public.match_fixtures where id=f and starting_lineup is null and lineup_locked_at is null) then raise exception 'STARTER_CLEAR_FAILED %',response;end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.club_competitions where id=z),'p_teams',jsonb_build_array(jsonb_build_object('fixture',f,'lineup',lineup)));
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'COMMITTED' then raise exception 'STARTER_RESAVE_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','ADD','p_event',goal_id,'p_kind','GOAL','p_participant',h,'p_minute',0);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'PRE_KICKOFF_GOAL_ACCEPTED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','START');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'KICKOFF_FAILED';end if;
 select lineup_locked_at into lock_at from public.match_fixtures where id=f;
 if lock_at is null then raise exception 'KICKOFF_NOT_LOCKED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',(select revision from public.club_competitions where id=z),'p_action','FIXTURE_STARTERS','p_teams',jsonb_build_array(jsonb_build_object('fixture',f,'lineup',lineup)),'p_reason','Change starters');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'FAILED' then raise exception 'LOCKED_STARTER_CHANGED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','ADD','p_event',goal_id,'p_kind','GOAL','p_participant',h2,'p_minute',1);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'BENCH_GOAL_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_participant',h);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'STARTER_GOAL_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','ADD','p_event',sub_id,'p_kind','SUBSTITUTION','p_participant',h,'p_assist',h2,'p_minute',2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'STARTER_SUB_FAILED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_event',gen_random_uuid(),'p_participant',h2,'p_assist',h,'p_minute',3);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'NORMAL_SUBSTITUTION_LIMIT_BYPASSED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','ADD','p_event',red_id,'p_kind','RED_CARD','p_participant',h2,'p_minute',4);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'DISMISSAL_FAILED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_event',gen_random_uuid(),'p_kind','GOAL','p_minute',5);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'DISMISSED_GOAL_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_kind','YELLOW_CARD','p_participant',aw2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'BENCH_CARD_FAILED';end if;
 -- Bench dismissal must not create a vacancy. Cross-team and duplicate replacement are also rejected.
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_event',gen_random_uuid(),'p_kind','RED_CARD','p_participant',aw2);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'BENCH_DISMISSAL_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','DISMISSAL_REPLACEMENT','p_participant',aw2,'p_assist',aw,'p_minute',6,'p_note','Petugas mengizinkan');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'BENCH_REPLACEMENT_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_participant',h2,'p_assist',aw);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'CROSS_TEAM_REPLACEMENT_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_assist',h,'p_note','');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'UNAUTHORIZED_REPLACEMENT_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_note','Petugas mengizinkan');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);response:=public.matchday_recovery_execute('manage_club_matchday',args);
 if response->>'status'<>'COMMITTED' or public.matchday_recovery_execute('manage_club_matchday',args) is distinct from response then raise exception 'AUTHORIZED_REPLACEMENT_FAILED %',response;end if;
 if not exists(select 1 from public.match_events where fixture_id=f and event_type='DISMISSAL_REPLACEMENT' and participant_id=h2 and incoming_participant_id=h and assist_participant_id is null) or not exists(select 1 from public.match_fixtures where id=f and home_score=1 and away_score=0) then raise exception 'REPLACEMENT_CORRUPTED_SCORE';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_event',gen_random_uuid());
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'DUPLICATE_REPLACEMENT_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_event',gen_random_uuid(),'p_kind','GOAL','p_participant',h,'p_assist',null,'p_note','');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'REPLACEMENT_PLAYER_GOAL_FAILED';end if;

 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f),'p_action','FINISH','p_played',jsonb_build_array(h,h2,aw,aw2),'p_keepers','[]'::jsonb);
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'FAILED' then raise exception 'FALSE_BENCH_APPEARANCE_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_played',jsonb_build_array(h,h2,aw));
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'COMMITTED' then raise exception 'LINEUP_FINISH_FAILED';end if;
 if not exists(select 1 from public.match_fixtures where id=f and home_score=2 and away_score=0 and lineup_locked_at=lock_at) or exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=aw2 and played) then raise exception 'LINEUP_FINAL_HISTORY_WRONG';end if;
end $$;
reset role;
do $$ declare f uuid; pid uuid; begin
 select id into f from public.match_fixtures where starting_lineup is not null and lineup_locked_at is not null;
 select participant_id into pid from public.fixture_participants where fixture_id=f limit 1;
 if f is null or pid is null then raise exception 'GUARD_TEST_FIXTURE_MISSING'; end if;
 begin delete from public.fixture_participants where fixture_id=f and participant_id=pid; raise exception 'LOCKED_ROSTER_DELETE_ACCEPTED'; exception when sqlstate '55000' then if SQLERRM<>'STARTING_LINEUP_ROSTER_LOCKED' then raise; end if; end;
 begin update public.match_fixtures set starting_lineup=null,lineup_locked_at=null where id=f; raise exception 'LOCKED_LINEUP_RESET_ACCEPTED'; exception when sqlstate '55000' then if SQLERRM<>'STARTING_LINEUP_LOCKED' then raise; end if; end;
 begin delete from public.match_fixtures where id=f; raise exception 'LOCKED_FIXTURE_DELETE_ACCEPTED'; exception when sqlstate '55000' then if SQLERRM<>'STARTING_LINEUP_ROSTER_LOCKED' then raise; end if; end;
 begin update public.competition_participants set team_id=(select away_team_id from public.match_fixtures where id=f) where id=pid and team_id<>(select away_team_id from public.match_fixtures where id=f); if not found then update public.competition_participants set team_id=(select home_team_id from public.match_fixtures where id=f) where id=pid; end if; raise exception 'LOCKED_PLAYER_TEAM_CHANGE_ACCEPTED'; exception when sqlstate '55000' then if SQLERRM<>'STARTING_LINEUP_ROSTER_LOCKED' then raise; end if; end;
end $$;
select 'CANONICAL_DISMISSAL_REPLACEMENT_PASS';
rollback;
