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
-- Matchday uses generated fixture and participants, not arbitrary client scores.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=10,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000004';
insert into public.club_players(id,club_id,display_name,position) values('43000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Synthetic extra','GK');
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position) select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; h uuid; ha uuid; aw uuid; r jsonb; req uuid:=gen_random_uuid(); goal uuid:=gen_random_uuid(); own uuid:=gen_random_uuid(); sv uuid:=gen_random_uuid(); begin
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 perform public.generate_club_competition(c,null,a,z,gen_random_uuid(),1);
 select id into f from public.match_fixtures where competition_id=z;
 select cp.id into h from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f order by cp.id limit 1;
 select cp.id into ha from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f and cp.id<>h limit 1;
 select cp.id into aw from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f limit 1;
 r:=public.manage_club_matchday(c,z,f,req,0,'START');
 if r->>'clock_end_at' is null or r->>'clock_remaining_ms' is distinct from '1200000' or r->>'revision' is distinct from '1' then raise exception 'clock start failed'; end if;
 if public.manage_club_matchday(c,z,f,req,0,'START') is distinct from r then raise exception 'clock replay'; end if;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),0,'PAUSE'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),1,'PAUSE');
 if r->>'clock_end_at' is not null then raise exception 'pause failed'; end if;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),2,'RESET');
 if r->>'clock_remaining_ms' is distinct from '1200000' or r->>'clock_end_at' is not null then raise exception 'reset failed'; end if;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),3,'ADD',goal,'GOAL',h,aw,2); raise exception 'opponent assist accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_ASSIST' then raise; end if; end;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),3,'ADD',goal,'GOAL',h,ha,21); raise exception 'invalid minute accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_MINUTE' then raise; end if; end;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),3,'ADD',goal,'GOAL',gen_random_uuid()); raise exception 'unknown player accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PARTICIPANT' then raise; end if; end;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),3,'ADD',goal,'GOAL',h,ha,2,'Goal');
 if r->>'home_score' is distinct from '1' or r->>'away_score' is distinct from '0' then raise exception 'goal score'; end if;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),4,'ADD',own,'OWN_GOAL',h,null,3);
 if r->>'home_score' is distinct from '1' or r->>'away_score' is distinct from '1' then raise exception 'own goal score'; end if;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),5,'ADD',sv,'SAVE',aw,null,4);
 if r->>'home_score' is distinct from '1' or r->>'away_score' is distinct from '1' then raise exception 'save changed score'; end if;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),6,'EDIT',goal,'GOAL',aw,null,2); raise exception 'edit without reason'; exception when invalid_parameter_value then if sqlerrm<>'REASON_REQUIRED' then raise; end if; end;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),6,'EDIT',goal,'GOAL',aw,null,2,p_reason=>'Correct scorer');
 if r->>'home_score' is distinct from '0' or r->>'away_score' is distinct from '2' or r#>>'{previous_event,participant_id}' is distinct from h::text then raise exception 'correction score/audit'; end if;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),7,'VOID',own,p_reason=>'Incorrect event');
 if r->>'away_score' is distinct from '1' or r#>>'{event,voided_at}' is null then raise exception 'void score'; end if;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),8,'ADD',own,'GOAL',h); raise exception 'void ID reused'; exception when object_not_in_prerequisite_state then if sqlerrm<>'EVENT_EXISTS' then raise; end if; end;
end $$;
reset role;
-- Synthetic expired deadline verifies real server time without sleeping.
update public.match_fixtures set clock_end_at=statement_timestamp()-interval '1 second',clock_remaining_ms=1000 where competition_id='83000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; r jsonb; begin
 select id into f from public.match_fixtures where competition_id=z;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),8,'START'); raise exception 'expired restart'; exception when object_not_in_prerequisite_state then if sqlerrm<>'CLOCK_EXPIRED' then raise; end if; end;
 r:=public.manage_club_matchday(c,z,f,gen_random_uuid(),8,'PAUSE');
 if r->>'clock_remaining_ms' is distinct from '0' or r->>'clock_end_at' is not null then raise exception 'expiry normalization'; end if;
end $$;
reset role;
select set_config('test.fixture_id',(select id::text from public.match_fixtures where competition_id='83000000-0000-4000-8000-000000000001'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.manage_club_matchday('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,gen_random_uuid(),9,'RESET'); raise exception 'member mutation'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.manage_club_matchday('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,gen_random_uuid(),9,'RESET'); raise exception 'cross club mutation'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.match_events)<>3 or (select count(*) from public.match_events where voided_at is not null)<>1 then raise exception 'event history lost'; end if;
 if not exists(select 1 from gasbola_private.attendance_requests where payload->>'action'='MATCH_EDIT' and result->'previous_event' is not null) then raise exception 'correction audit missing'; end if;
 if has_function_privilege('anon','public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Isolate server-minute assertions from the rest of this fixture's history.
savepoint server_minute;
update public.match_fixtures set clock_end_at=clock_timestamp()+interval '12 minutes 30 seconds'
where id=current_setting('test.fixture_id')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare
 c uuid:='22000000-0000-4000-8000-000000000001';
 z uuid:='83000000-0000-4000-8000-000000000001';
 f uuid:=current_setting('test.fixture_id')::uuid;
 p uuid; ev uuid:=gen_random_uuid(); request_id uuid:=gen_random_uuid(); answer jsonb;
begin
 select participant_id into strict p from public.fixture_participants where fixture_id=f order by participant_id limit 1;
 answer:=public.manage_club_matchday(c,z,f,request_id,9,'ADD',ev,'GOAL',p);
 if answer#>>'{event,minute}' is distinct from '7' then raise exception 'server minute not derived'; end if;
 if public.manage_club_matchday(c,z,f,request_id,9,'ADD',ev,'GOAL',p) is distinct from answer then raise exception 'different replay'; end if;
 answer:=public.manage_club_matchday(c,z,f,gen_random_uuid(),10,'ADD',gen_random_uuid(),'GOAL',p,null,3);
 if answer#>>'{event,minute}' is distinct from '3' then raise exception 'manual minute overwritten'; end if;
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),11,'PAUSE');
 answer:=public.manage_club_matchday(c,z,f,gen_random_uuid(),12,'ADD',gen_random_uuid(),'GOAL',p);
 if answer#>>'{event,minute}' is not null then raise exception 'minute invented while stopped'; end if;
end $$;
rollback to savepoint server_minute;
-- Finished fixture cannot be mutated even by owner.
update public.match_fixtures set status='FINISHED',clock_end_at=null where competition_id='83000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.manage_club_matchday('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,gen_random_uuid(),9,'RESET'); raise exception 'finished clock accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'INVALID_STATE' then raise; end if; end;
end $$;
reset role;
select 'PASS: matchday clock, events, corrections, score, expiry, final-state lock and access' as result;
rollback;