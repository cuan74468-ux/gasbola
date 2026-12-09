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
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; t uuid; req uuid; args jsonb; points jsonb; rev bigint; f uuid; before_f jsonb; before_fp jsonb; reply jsonb;
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',3,'p_duration',20,'p_count',3,'p_format','TROFEO','p_legs',1);
 if public.matchday_recovery_reserve('save_club_agenda_plan',args)->>'status'<>'PENDING' or public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'COMMITTED' then raise exception 'PLAN_FAILED';end if;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 if public.matchday_recovery_reserve('generate_club_competition',args)->>'status'<>'PENDING' or public.matchday_recovery_execute('generate_club_competition',args)->>'status'<>'COMMITTED' then raise exception 'DRAW_FAILED';end if;
 select id into t from public.competition_teams where competition_id=z and team_slot=1;
 select revision into rev from public.club_competitions where id=z;
 select jsonb_agg(jsonb_build_object('id',id,'x',25,'y',75) order by id) into points from public.competition_participants where competition_id=z and team_id=t and not is_replacement;
 select jsonb_agg(to_jsonb(f0) order by id) into before_f from public.match_fixtures f0 where competition_id=z;
 select jsonb_agg(to_jsonb(fp) order by fixture_id,participant_id) into before_fp from public.fixture_participants fp where competition_id=z;
 req:=gen_random_uuid();args:=jsonb_build_object('p_club',c,'p_competition',z,'p_request',req,'p_revision',rev,'p_action','FORMATION','p_teams',jsonb_build_array(jsonb_build_object('id',t,'points',points)),'p_reason','Set formation');
 if public.matchday_recovery_reserve('edit_club_competition_teams',args)->>'status'<>'PENDING' then raise exception 'FORMATION_RESERVE';end if;
 reply:=public.matchday_recovery_execute('edit_club_competition_teams',args);
 if reply->>'status'<>'COMMITTED' then raise exception 'FORMATION_EXECUTE %',reply;end if;
 if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'COMMITTED' then raise exception 'FORMATION_REPLAY';end if;
 if (select revision from public.club_competitions where id=z)<>rev+1 or exists(select 1 from public.competition_participants where competition_id=z and team_id=t and (formation_x is distinct from 25 or formation_y is distinct from 75)) or exists(select 1 from public.competition_participants where competition_id=z and team_id<>t and (formation_x is not null or formation_y is not null)) then raise exception 'FORMATION_PERSISTENCE';end if;
 if before_f is distinct from (select jsonb_agg(to_jsonb(f0) order by id) from public.match_fixtures f0 where competition_id=z) or before_fp is distinct from (select jsonb_agg(to_jsonb(fp) order by fixture_id,participant_id) from public.fixture_participants fp where competition_id=z) then raise exception 'FIXTURE_MUTATION';end if;
 -- Failed requests are isolated in a subtransaction; no residual pending receipt.
 begin
  args:=args||jsonb_build_object('p_request',gen_random_uuid(),'p_revision',rev+1,'p_teams',jsonb_build_array(jsonb_build_object('id',t,'points',jsonb_set(points,'{0,x}','100'))));
  perform public.matchday_recovery_reserve('edit_club_competition_teams',args);
  if public.matchday_recovery_execute('edit_club_competition_teams',args)->>'status'<>'FAILED' then raise exception 'INVALID_POINT_ACCEPTED';end if;
  raise exception 'EXPECTED_REJECT' using errcode='P1234';
 exception when sqlstate 'P1234' then null;end;
 if (select revision from public.club_competitions where id=z)<>rev+1 then raise exception 'REJECT_MUTATED_REVISION';end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from gasbola_private.attendance_requests where payload->>'action'='COMPETITION_FORMATION' and result->>'action'='FORMATION') then raise exception 'MISSING_FORMATION_AUDIT';end if;
end $$;
select 'CANONICAL_FORMATION_JOURNAL_PASS';
rollback;
