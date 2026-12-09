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
insert into public.club_seasons(id,club_id,name,starts_on,ends_on,capacity,registration_open) values ('82000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Manual calendar',(now() at time zone 'Asia/Jakarta')::date,(now() at time zone 'Asia/Jakarta')::date+7,20,true);
insert into public.season_entries(club_id,season_id,player_id,position,entry_order) select club_id,'82000000-0000-4000-8000-000000000001',id,position,row_number() over(order by id) from public.club_players where id in ('42000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','42000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000001","session_id":"93000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001';s uuid:='82000000-0000-4000-8000-000000000001';z uuid:='83000000-0000-4000-8000-000000000001';d date:=(now() at time zone 'Asia/Jakarta')::date+2;days jsonb;args jsonb;actual jsonb;rev bigint:=0;reply jsonb;bad jsonb;
begin
 days:=jsonb_build_array(jsonb_build_object('date',d,'time','19:00','matches','[[2,3,"19:00"],[1,3,"19:35"],[1,2,"20:20"]]'::jsonb));
 args:=jsonb_build_object('p_club',c,'p_season',s,'p_request',gen_random_uuid(),'p_revision',rev,'p_teams',3,'p_duration',15,'p_count',3,'p_format','LEAGUE_TABLE','p_legs',1,'p_days',days,'p_venue','Arena');
 perform public.matchday_recovery_reserve('save_club_season_plan',args);
 if public.matchday_recovery_execute('save_club_season_plan',args)->>'status'<>'COMMITTED' then raise exception 'MANUAL_SAVE_FAILED';end if;
 if (select plan_days from public.club_seasons where id=s) is distinct from days then raise exception 'MANUAL_READBACK';end if;
 for bad in select value from jsonb_array_elements(jsonb_build_array(jsonb_set(days,'{0,matches,1,2}','"19:05"'),jsonb_set(days,'{0,matches,1}', '[2,3,"19:35"]'),jsonb_build_array(jsonb_build_object('date',d,'time','19:00')))) loop
  begin
   args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',1,'p_days',bad);
   perform public.matchday_recovery_reserve('save_club_season_plan',args);
   if public.matchday_recovery_execute('save_club_season_plan',args)->>'status'<>'FAILED' then raise exception 'INVALID_MANUAL_ACCEPTED';end if;
   raise exception 'EXPECTED_REJECTION' using errcode='P1234';
  exception when sqlstate 'P1234' then null;end;
 end loop;
 if (select revision from public.club_seasons where id=s)<>1 then raise exception 'REJECT_MUTATED';end if;
 args:=jsonb_build_object('p_club',c,'p_season',s,'p_agenda',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 reply:=public.matchday_recovery_execute('generate_club_competition',args);
 if reply->>'status'<>'COMMITTED' then raise exception 'MANUAL_GENERATE %',reply;end if;
 select jsonb_agg(jsonb_build_array(h.team_slot,a.team_slot,to_char(f.starts_at at time zone 'Asia/Jakarta','HH24:MI')) order by f.fixture_number) into actual from public.match_fixtures f join public.competition_teams h on h.id=f.home_team_id and h.competition_id=f.competition_id join public.competition_teams a on a.id=f.away_team_id and a.competition_id=f.competition_id where f.competition_id=z;
 if actual is distinct from days->0->'matches' then raise exception 'MANUAL_GENERATION_MISMATCH %',actual;end if;
end $$;
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001';a uuid:='52000000-0000-4000-8000-000000000004';z uuid:='83000000-0000-4000-8000-000000000002';prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"},{"label":"Hijau","color":"#00ff00"}],"matches":[[2,3,"18:10"],[1,3,"18:45"],[1,2,"19:20"]]}';args jsonb;actual jsonb;reply jsonb;
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',3,'p_duration',15,'p_count',3,'p_format','TROFEO','p_legs',1,'p_preparation',prep);
 perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
 reply:=public.matchday_recovery_execute('save_club_agenda_plan',args);
 if reply->>'status'<>'COMMITTED' then raise exception 'MANUAL_AGENDA_SAVE %',reply;end if;
 if (select team_preparation from public.club_agendas where id=a) is distinct from prep then raise exception 'MANUAL_AGENDA_READBACK';end if;
 begin
  args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_expected_revision',1,'p_preparation',prep-'matches');
  perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
  if public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'FAILED' then raise exception 'MANUAL_AGENDA_LOSS_ACCEPTED';end if;
  raise exception 'EXPECTED_REJECT' using errcode='P1234';
 exception when sqlstate 'P1234' then null;end;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 reply:=public.matchday_recovery_execute('generate_club_competition',args);
 if reply->>'status'<>'COMMITTED' then raise exception 'MANUAL_AGENDA_GENERATE %',reply;end if;
 select jsonb_agg(jsonb_build_array(h.team_slot,b.team_slot,to_char(f.starts_at at time zone 'Asia/Jakarta','HH24:MI')) order by f.fixture_number) into actual from public.match_fixtures f join public.competition_teams h on h.id=f.home_team_id and h.competition_id=f.competition_id join public.competition_teams b on b.id=f.away_team_id and b.competition_id=f.competition_id where f.competition_id=z;
 if actual is distinct from prep->'matches' then raise exception 'MANUAL_AGENDA_GENERATION_MISMATCH %',actual;end if;
end $$;
reset role;
select 'CANONICAL_MANUAL_AGENDA_PASS';
select 'CANONICAL_MANUAL_CALENDAR_PASS';
rollback;
