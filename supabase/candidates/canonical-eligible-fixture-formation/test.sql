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
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f1 uuid;f2 uuid;f3 uuid; h uuid; away_player uuid; team uuid; args jsonb; receipt jsonb; ev uuid; card2 uuid; participants uuid[]; rev bigint; eligible_points jsonb; all_points jsonb; rules jsonb:='{"secondYellow":true,"redBan":1,"yellowLimit":2,"yellowBan":1}';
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
 select revision into rev from public.club_competitions where id=z;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',rev,'p_action','DISCIPLINE_POLICY','p_teams',jsonb_build_array(jsonb_build_object('policy',rules)),'p_reason','Configure card rules');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'COMMITTED' then raise exception 'POLICY_CONFIG_FAILED';end if;
 if (select discipline_policy from public.club_competitions where id=z) is distinct from rules then raise exception 'POLICY_NOT_PERSISTED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f2,'p_request',gen_random_uuid(),'p_revision',0,'p_action','START');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'OUT_OF_ORDER_ACCEPTED';end if;
 for i in 1..2 loop
  ev:=gen_random_uuid();card2:=ev;
  args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',ev,'p_kind','YELLOW_CARD','p_participant',h,'p_minute',i);
  perform public.matchday_recovery_reserve('manage_club_matchday',args);
  if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'CARD_FAILED';end if;
 end loop;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_event',gen_random_uuid(),'p_kind','GOAL');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'DISMISSED_GOAL_ACCEPTED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','VOID','p_event',card2,'p_reason','Incorrect second yellow');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'CARD_VOID_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','GOAL','p_participant',h,'p_minute',4);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'VOID_DID_NOT_RESTORE_ELIGIBILITY';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_event',gen_random_uuid(),'p_kind','RED_CARD','p_minute',5);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'DIRECT_RED_FAILED';end if;
 select array_agg(participant_id) into participants from public.fixture_participants where fixture_id=f1;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','FINISH','p_played',to_jsonb(participants),'p_keepers','[]'::jsonb);
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'COMMITTED' then raise exception 'POLICY_FINISH_FAILED';end if;
 if not exists(select 1 from public.match_fixtures where id=f1 and home_score+away_score=1) then raise exception 'POLICY_CHANGED_SCORE';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f2,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f2),'p_action','ADD','p_event',gen_random_uuid(),'p_kind','GOAL','p_participant',h,'p_minute',1);
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'FAILED' then raise exception 'SUSPENDED_GOAL_ACCEPTED';end if;
 -- The next fixture cannot save a suspended player on the pitch, even through direct RPC.
 select jsonb_agg(jsonb_build_object('id',fp.participant_id,'x',25,'y',75) order by fp.participant_id),jsonb_agg(jsonb_build_object('id',fp.participant_id,'x',30,'y',70) order by fp.participant_id) filter(where fp.participant_id<>h) into all_points,eligible_points from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.fixture_id=f2 and cp.team_id=team;
 if eligible_points is null then raise exception 'TEST_ELIGIBLE_POOL_EMPTY';end if;
 select revision into rev from public.club_competitions where id=z;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',rev,'p_action','FIXTURE_FORMATION','p_teams',jsonb_build_array(jsonb_build_object('fixture',f2,'id',team,'points',all_points)),'p_reason','Attempt suspended formation');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'FAILED' then raise exception 'SUSPENDED_FORMATION_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_teams',jsonb_build_array(jsonb_build_object('fixture',f2,'id',team,'points',eligible_points)),'p_reason','Eligible formation');
 perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'COMMITTED' then raise exception 'ELIGIBLE_FORMATION_FAILED';end if;
 if exists(select 1 from public.fixture_participants where fixture_id=f2 and participant_id=h and (formation_x is not null or formation_y is not null)) or not exists(select 1 from public.fixture_participants where fixture_id=f2 and participant_id<>h and formation_x=30 and formation_y=70) then raise exception 'ELIGIBLE_COORDINATES_FAILED';end if;
 select array_agg(participant_id) into participants from public.fixture_participants where fixture_id=f2;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f2,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f2),'p_action','FINISH','p_played',to_jsonb(participants),'p_keepers','[]'::jsonb);
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'FAILED' then raise exception 'SUSPENDED_LINEUP_ACCEPTED';end if;
 args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_played',to_jsonb(array_remove(participants,h)));
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'COMMITTED' then raise exception 'SUSPENSION_SERVICE_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f1,'p_request',gen_random_uuid(),'p_revision',(select revision from public.match_fixtures where id=f1),'p_action','REOPEN','p_reason','Late correction');
 perform public.matchday_recovery_reserve('finalize_club_match',args);
 if public.matchday_recovery_execute('finalize_club_match',args)->>'status'<>'FAILED' then raise exception 'LATE_HISTORY_REOPEN_ACCEPTED';end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','gasbola_private.fixture_suspended_participants(uuid,uuid,uuid)','EXECUTE') or has_function_privilege('authenticated','gasbola_private.fixture_suspended_participants(uuid,uuid,uuid)','EXECUTE') then raise exception 'PRIVATE_HELPER_EXPOSED';end if;
end $$;
select 'CANONICAL_ELIGIBLE_FIXTURE_FORMATION_PASS';
rollback;
