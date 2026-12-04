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
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select public.save_club_agenda_plan('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004',0,gen_random_uuid(),3,20,3,'TROFEO',1);
select public.generate_club_competition('22000000-0000-4000-8000-000000000001',null,'52000000-0000-4000-8000-000000000004','83000000-0000-4000-8000-000000000001',gen_random_uuid(),1);
reset role;
update public.competition_participants set formation_x=50,formation_y=50 where competition_id='83000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; t1 uuid; t2 uuid; t3 uuid; p1 uuid; p2 uuid; identity_data jsonb; roster_data jsonb; r jsonb; req uuid:=gen_random_uuid(); rev bigint; f uuid; begin
 select id into t1 from public.competition_teams where competition_id=z and team_slot=1;
 select id into t2 from public.competition_teams where competition_id=z and team_slot=2;
 select id into t3 from public.competition_teams where competition_id=z and team_slot=3;
 select id into p1 from public.competition_participants where competition_id=z and team_id=t1 and position='FW';
 select id into p2 from public.competition_participants where competition_id=z and team_id=t2 and position='FW';
 select revision into rev from public.club_competitions where id=z;
 select jsonb_agg(jsonb_build_object('id',id,'label',' Skuad '||team_slot||' ','color','#ABCDEF') order by team_slot) into identity_data from public.competition_teams where competition_id=z;
 begin perform public.edit_club_competition_teams(c,z,gen_random_uuid(),rev,'IDENTITY',jsonb_set(identity_data,'{1,label}','"skuad 1"'),'Duplicate label'); raise exception 'duplicate label accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_TEAMS' then raise; end if; end;
 r:=public.edit_club_competition_teams(c,z,req,rev,'IDENTITY',identity_data,'Rename teams');
 if r->>'revision' is distinct from (rev+1)::text or not exists(select 1 from public.competition_teams where id=t1 and label='Skuad 1' and color='#abcdef') then raise exception 'identity update failed'; end if;
 if public.edit_club_competition_teams(c,z,req,rev,'IDENTITY',identity_data,'Rename teams') is distinct from r then raise exception 'replay failed'; end if;
 select jsonb_agg(jsonb_build_object('id',t.id,'participant_ids',(select jsonb_agg(cp.id order by cp.id) from public.competition_participants cp where cp.competition_id=z and (case when cp.id=p1 then t2 when cp.id=p2 then t1 else cp.team_id end)=t.id)) order by t.team_slot) into roster_data from public.competition_teams t where t.competition_id=z;
 begin perform public.edit_club_competition_teams(c,z,gen_random_uuid(),rev+1,'ROSTER',jsonb_set(roster_data,'{0,participant_ids}',jsonb_build_array(p2)),'Missing player'); raise exception 'incomplete roster accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_ROSTER' then raise; end if; end;
 r:=public.edit_club_competition_teams(c,z,gen_random_uuid(),rev+1,'ROSTER',roster_data,'Balance squads');
 if r->>'revision' is distinct from (rev+2)::text or jsonb_array_length(r->'formation_reset_teams')<>2 or jsonb_array_length(r->'previous')<>6 then raise exception 'roster edit result'; end if;
 if not exists(select 1 from public.competition_participants where id=p1 and team_id=t2 and formation_x is null) or not exists(select 1 from public.competition_participants where id=p2 and team_id=t1 and formation_x is null) or (select count(*) from public.competition_participants where team_id=t3 and formation_x=50)<>2 then raise exception 'formation reset/identity mismatch'; end if;
 if exists(select 1 from public.fixture_participants fp join public.match_fixtures mf on mf.id=fp.fixture_id join public.competition_participants cp on cp.id=fp.participant_id where fp.competition_id=z and cp.team_id not in(mf.home_team_id,mf.away_team_id)) or (select count(*) from public.fixture_participants where competition_id=z)<>12 or (select count(*) from public.match_fixtures where competition_id=z and revision=1)<>3 then raise exception 'fixture eligibility mismatch'; end if;
 select id into f from public.match_fixtures where competition_id=z and fixture_number=1;
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),1,'START');
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),2,'RESET');
 select revision into rev from public.club_competitions where id=z;
 begin perform public.edit_club_competition_teams(c,z,gen_random_uuid(),rev,'ROSTER',roster_data,'After clock'); raise exception 'started roster accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.edit_club_competition_teams(c,z,gen_random_uuid(),rev,'IDENTITY',identity_data,'After clock'); raise exception 'started identity accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.edit_club_competition_teams('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',gen_random_uuid(),0,'IDENTITY','[]','Unauthorized'); raise exception 'member allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.edit_club_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
select 'PASS: competition team identity, manual roster, fixture eligibility, formation reconciliation and activity lock' as result;
rollback;