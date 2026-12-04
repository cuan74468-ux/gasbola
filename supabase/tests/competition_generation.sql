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
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; ca uuid:='52000000-0000-4000-8000-000000000001'; comp uuid:='83000000-0000-4000-8000-000000000001'; ac uuid:='83000000-0000-4000-8000-000000000002'; req uuid:=gen_random_uuid(); d date:=(now() at time zone 'Asia/Jakarta')::date; r jsonb; prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"}]}'; pts jsonb:='[{"x":50,"y":90},{"x":25,"y":65},{"x":75,"y":65},{"x":25,"y":30},{"x":75,"y":30}]';
begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Synthetic league',d,d+7,20,true);
 perform public.save_club_season_plan(c,s,gen_random_uuid(),0,3,20,6,'LEAGUE_TABLE',2,jsonb_build_array(jsonb_build_object('date',d+1,'time','18:00'),jsonb_build_object('date',d+2,'time','18:00')),'Arena');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'ADD',1,'Enroll');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'ADD',2,'Enroll');
 begin perform public.generate_club_competition(c,s,null,comp,gen_random_uuid(),3); raise exception 'insufficient accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'INSUFFICIENT_PARTICIPANTS' then raise; end if; end;
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',3,'Enroll');
 perform public.save_club_agenda_plan(c,ca,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 r:=public.generate_club_competition(c,s,null,comp,req,4);
 if r->>'teams' is distinct from '3' or r->>'fixtures' is distinct from '6' or r->>'participants' is distinct from '3' or r->>'source_revision' is distinct from '5' then raise exception 'league generation failed'; end if;
 if public.generate_club_competition(c,s,null,comp,req,4) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.generate_club_competition(c,s,null,gen_random_uuid(),req,4); raise exception 'conflicting replay accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.generate_club_competition(c,s,null,gen_random_uuid(),gen_random_uuid(),5); raise exception 'duplicate source accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.generate_club_competition(c,null,ca,'83000000-0000-4000-8000-000000000003',gen_random_uuid(),1); raise exception 'collision accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_CONFLICT' then raise; end if; end;
 if exists(select 1 from public.club_competitions where id='83000000-0000-4000-8000-000000000003') or not exists(select 1 from public.club_agendas where id=ca and status='OPEN' and revision=1) then raise exception 'collision rollback failed'; end if;
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1,prep);
 perform public.manage_club_formation_draft(c,null,a,gen_random_uuid(),1,1,'SAVE',pts);
 perform public.manage_club_formation_draft(c,null,a,gen_random_uuid(),2,2,'SAVE',pts);
 r:=public.generate_club_competition(c,null,a,ac,gen_random_uuid(),3);
 if r->>'fixtures' is distinct from '1' or r->>'participants' is distinct from '10' or r->>'source_revision' is distinct from '4' then raise exception 'agenda generation failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.generate_club_competition('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',null,gen_random_uuid(),gen_random_uuid(),5); raise exception 'member generation accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare c uuid:='83000000-0000-4000-8000-000000000001'; ac uuid:='83000000-0000-4000-8000-000000000002'; begin
 if (select count(*) from public.match_fixtures where competition_id=c)<>6 or (select count(*) from public.fixture_participants where competition_id=c)<>12 then raise exception 'league fixture count'; end if;
 if exists(select 1 from public.match_fixtures where competition_id=c group by home_team_id,away_team_id having count(*)<>1) then raise exception 'duplicate directed pairing'; end if;
 if (select count(distinct (starts_at at time zone 'Asia/Jakarta')::date) from public.match_fixtures where competition_id=c)<>2 then raise exception 'day allocation'; end if;
 if exists(select 1 from public.club_seasons where id='82000000-0000-4000-8000-000000000001' and registration_open) then raise exception 'registration open'; end if;
 if (select count(*) from public.competition_participants where competition_id=ac and formation_x is not null and formation_y is not null)<>10 or (select count(*) from public.fixture_participants where competition_id=ac)<>10 then raise exception 'formation/fixture snapshot missing'; end if;
 if exists(select 1 from public.competition_participants where competition_id=ac and guest_id='62000000-0000-4000-8000-000000000002') or not exists(select 1 from public.competition_participants where competition_id=ac and guest_id='62000000-0000-4000-8000-000000000001') then raise exception 'guest inclusion'; end if;
 if (select count(distinct team_id) from public.competition_participants where competition_id=ac and position='GK')<>2 then raise exception 'GK distribution'; end if;
 if not exists(select 1 from public.agenda_guests where id='62000000-0000-4000-8000-000000000002' and status='REJECTED' and revision=1) or (select count(*) from gasbola_private.guest_status_history where guest_id='62000000-0000-4000-8000-000000000002' and action='REJECT')<>1 then raise exception 'guest audit'; end if;
 if not exists(select 1 from public.club_agendas where id='52000000-0000-4000-8000-000000000004' and status='CLOSED' and not guest_open) then raise exception 'agenda not closed'; end if;
 if has_function_privilege('anon','public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
select 'PASS: competition generation, round robin, assigned guests/formations, fixture participants and collision rollback' as result;
rollback;