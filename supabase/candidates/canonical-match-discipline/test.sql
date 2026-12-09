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
-- Synthetic competition generation; all writes roll back.
insert into auth.users(id,aud,role,email) values ('12000000-0000-4000-8000-000000000004','authenticated','authenticated','gasbola-competition-guest@example.invalid');
update public.club_agendas set kind='INTERNAL_MATCH',capacity=12,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+3)+time '18:00') at time zone 'Asia/Jakarta',guest_capacity=2,guest_open=true where id='52000000-0000-4000-8000-000000000004';
update public.club_agendas set kind='INTERNAL_MATCH',capacity=12,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:10') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000001';
insert into public.club_players(id,club_id,display_name,position)
select ('43000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'22000000-0000-4000-8000-000000000001','Synthetic '||i,case when i=1 then 'GK' else 'FW' end from generate_series(1,6) i;
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000001',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001' and id in ('42000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002');
insert into public.agenda_guests(id,club_id,agenda_id,user_id,display_name,position,status) values
('62000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','12000000-0000-4000-8000-000000000003','Guest approved','FW','APPROVED'),
('62000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','12000000-0000-4000-8000-000000000004','Guest pending','FW','PENDING');


insert into auth.sessions(id,user_id,not_after) values ('93000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001',now()+interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000001","session_id":"93000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001';a uuid:='52000000-0000-4000-8000-000000000004';z uuid:='83000000-0000-4000-8000-000000000001';f uuid;h uuid;w uuid;args jsonb;receipt jsonb;ev uuid;rev bigint:=0;k text;red uuid;
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',2,'p_duration',20,'p_count',1,'p_format','FRIENDLY','p_legs',1);
 perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
 if public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'COMMITTED' then raise exception 'DISCIPLINE_PLAN';end if;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 if public.matchday_recovery_execute('generate_club_competition',args)->>'status'<>'COMMITTED' then raise exception 'DISCIPLINE_DRAW';end if;
 select id into f from public.match_fixtures where competition_id=z;
 select cp.id into h from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f limit 1;
 select cp.id into w from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f limit 1;
 foreach k in array ARRAY['GOAL','YELLOW_CARD','RED_CARD','FOUL'] loop
  ev:=gen_random_uuid();if k='RED_CARD' then red:=ev;end if;
  args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',rev,'p_action','ADD','p_event',ev,'p_kind',k,'p_participant',h,'p_minute',5);
  perform public.matchday_recovery_reserve('manage_club_matchday',args);receipt:=public.matchday_recovery_execute('manage_club_matchday',args);
  if receipt->>'status'<>'COMMITTED' then raise exception 'DISCIPLINE_ADD % %',k,receipt;end if;
  if public.matchday_recovery_execute('manage_club_matchday',args) is distinct from receipt then raise exception 'DISCIPLINE_REPLAY';end if;
  rev:=rev+1;
  if not exists(select 1 from public.match_fixtures where id=f and home_score=1 and away_score=0 and revision=rev) then raise exception 'DISCIPLINE_SCORE_CHANGED';end if;
 end loop;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',rev,'p_action','EDIT','p_event',red,'p_kind','YELLOW_CARD','p_participant',w,'p_minute',6,'p_reason','Correct card');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'DISCIPLINE_EDIT';end if;
 rev:=rev+1;
 args:=jsonb_build_object('p_club',c,'p_competition',z,'p_fixture',f,'p_request',gen_random_uuid(),'p_revision',rev,'p_action','VOID','p_event',red,'p_reason','Incorrect card');
 perform public.matchday_recovery_reserve('manage_club_matchday',args);
 if public.matchday_recovery_execute('manage_club_matchday',args)->>'status'<>'COMMITTED' then raise exception 'DISCIPLINE_VOID';end if;
 if not exists(select 1 from public.match_events where id=red and voided_at is not null and event_type='YELLOW_CARD') or not exists(select 1 from public.match_fixtures where id=f and home_score=1 and away_score=0 and revision=rev+1) then raise exception 'DISCIPLINE_VOID_SCORE';end if;
end $$;
reset role;
select 'CANONICAL_DISCIPLINE_PASS';
rollback;
