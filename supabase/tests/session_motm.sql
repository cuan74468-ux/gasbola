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
-- Fixture-only replacement leaves the base team and other fixtures untouched.
insert into public.club_players(id,club_id,display_name,position) values
('43000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Extra GK','GK'),
('43000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','Reserve FW','FW'),
('43000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000001','Reserve GK','GK'),
('43000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000001','Reserve FW 2','FW');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; f2 uuid; h uuid; hg uuid; aw uuid; sub uuid; sub2 uuid; d date:=(now() at time zone 'Asia/Jakarta')::date; req uuid:=gen_random_uuid(); r jsonb; v_played uuid[]; player uuid:='43000000-0000-4000-8000-000000000002'; begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Replacement test',d,d+7,20,false);
 perform public.save_club_season_plan(c,s,gen_random_uuid(),0,2,20,2,'LEAGUE_TABLE',2,jsonb_build_array(jsonb_build_object('date',d+1,'time','18:00')),'Arena');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'ADD',1,'Enroll GK');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'ADD',2,'Enroll FW');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',3,'Enroll FW');
 perform public.manage_club_season_entry(c,s,'43000000-0000-4000-8000-000000000001',gen_random_uuid(),'ADD',4,'Enroll GK');
 perform public.generate_club_competition(c,s,null,z,gen_random_uuid(),5);
 select id into f from public.match_fixtures where competition_id=z and fixture_number=1;
 select id into f2 from public.match_fixtures where competition_id=z and fixture_number=2;
 select cp.id into h from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f and cp.position='FW';
 select cp.id into hg from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f and cp.position='GK';
 select cp.id into aw from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f and cp.position='FW';
 begin perform public.manage_club_fixture_replacement(c,z,f,hg,gen_random_uuid(),0,'REPLACE',player,'Invalid GK replacement'); raise exception 'position accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_POSITION_FULL' then raise; end if; end;
 r:=public.manage_club_fixture_replacement(c,z,f,h,req,0,'REPLACE',player,'Unavailable'); sub:=(r->>'replacement_participant_id')::uuid;
 if r->>'revision' is distinct from '1' or sub is null then raise exception 'replacement failed'; end if;
 if public.manage_club_fixture_replacement(c,z,f,h,req,0,'REPLACE',player,'Unavailable') is distinct from r then raise exception 'replay failed'; end if;
 if exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=h) or not exists(select 1 from public.fixture_participants where fixture_id=f2 and participant_id=h) or not exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=sub) then raise exception 'fixture isolation failed'; end if;
 begin perform public.manage_club_fixture_replacement(c,z,f,aw,gen_random_uuid(),1,'REPLACE',player,'Opposite team'); raise exception 'same replacement opposing team'; exception when object_not_in_prerequisite_state then if sqlerrm<>'REPLACEMENT_TEAM_CONFLICT' then raise; end if; end;
 r:=public.manage_club_fixture_replacement(c,z,f,h,gen_random_uuid(),1,'UNDO',null,'Original returns');
 if r->>'active_participant_id' is distinct from h::text or exists(select 1 from public.fixture_replacements where fixture_id=f) then raise exception 'undo failed'; end if;
 r:=public.manage_club_fixture_replacement(c,z,f,h,gen_random_uuid(),2,'REPLACE',player,'Original unavailable');
 if r->>'replacement_participant_id' is distinct from sub::text then raise exception 'identity not reused'; end if;
 r:=public.manage_club_fixture_replacement(c,z,f,h,gen_random_uuid(),3,'REPLACE','43000000-0000-4000-8000-000000000004','Different reserve'); sub2:=(r->>'replacement_participant_id')::uuid;
 if r->>'previous_replacement' is distinct from sub::text or exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=sub) then raise exception 'change replacement failed'; end if;
 begin perform public.manage_club_manual_roster(c,'43000000-0000-4000-8000-000000000004',gen_random_uuid(),'RETIRE',0,p_reason=>'Retire active reserve'); raise exception 'active fixture retirement accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'MEMBER_IN_MATCH' then raise; end if; end;
 begin perform public.manage_club_matchday(c,z,f,gen_random_uuid(),4,'ADD',gen_random_uuid(),'GOAL',h); raise exception 'replaced scorer accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PARTICIPANT' then raise; end if; end;
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),4,'ADD',gen_random_uuid(),'GOAL',sub2);
 begin perform public.manage_club_fixture_replacement(c,z,f,h,gen_random_uuid(),5,'UNDO',null,'Late undo'); raise exception 'event-bearing replacement undone'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f;
 perform public.finalize_club_match(c,z,f,gen_random_uuid(),5,'FINISH',v_played,sub2,'{}',true,true);
 if not exists(select 1 from public.club_player_statistics(c,z) where identity_id=sub2 and goals=1 and played=1 and motm=1) or not exists(select 1 from public.club_player_statistics(c,null,'43000000-0000-4000-8000-000000000004') where goals=1 and played=1) then raise exception 'replacement statistic missing'; end if;
 if not exists(select 1 from public.club_player_statistics(c,z) where identity_id=h and played=0 and goals=0) then raise exception 'original credited'; end if;
 begin perform public.set_club_session_motm(c,z,d+1,sub2,gen_random_uuid(),(select revision from public.club_competitions where id=z)); raise exception 'incomplete session award accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SESSION_NOT_FINISHED' then raise; end if; end;
 perform public.manage_club_matchday(c,z,f2,gen_random_uuid(),0,'START');
 perform public.manage_club_matchday(c,z,f2,gen_random_uuid(),1,'RESET');
 begin perform public.manage_club_fixture_replacement(c,z,f2,h,gen_random_uuid(),2,'REPLACE',player,'Started match'); raise exception 'clock history ignored'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
select set_config('test.fixture_id',(select id::text from public.match_fixtures where competition_id='83000000-0000-4000-8000-000000000001' and fixture_number=2),true);
select set_config('test.original_id',(select original_participant_id::text from public.fixture_replacements limit 1),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.manage_club_fixture_replacement('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,current_setting('test.original_id')::uuid,gen_random_uuid(),2,'REPLACE','43000000-0000-4000-8000-000000000002','Unauthorized'); raise exception 'member write'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from public.fixture_replacements) then raise exception 'cross-club read'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text)','EXECUTE') or has_table_privilege('authenticated','public.fixture_replacements','INSERT') then raise exception 'grant leak'; end if;
 if (select count(*) from gasbola_private.attendance_requests where payload->>'action'='FIXTURE_UNDO')<>1 then raise exception 'undo audit missing'; end if;
end $$;
-- Finish the second fixture and award session MOTM, then reopen to invalidate it.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; f1 uuid; f2 uuid; winner uuid; other uuid; v_played uuid[]; d date; rev bigint; req uuid:=gen_random_uuid(); r jsonb; begin
 select id,(starts_at at time zone 'Asia/Jakarta')::date into f1,d from public.match_fixtures where competition_id=z and fixture_number=1;
 select id into f2 from public.match_fixtures where competition_id=z and fixture_number=2;
 select participant_id into winner from public.fixture_participants where fixture_id=f1 and motm;
 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f2;
 perform public.finalize_club_match(c,z,f2,gen_random_uuid(),2,'FINISH',v_played,null,'{}',true,true);
 select revision into rev from public.club_competitions where id=z;
 begin perform public.set_club_session_motm(c,z,d,gen_random_uuid(),gen_random_uuid(),rev); raise exception 'nonparticipant award accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PARTICIPANT' then raise; end if; end;
 r:=public.set_club_session_motm(c,z,d,winner,req,rev);
 if r->>'participant_id' is distinct from winner::text or r->>'revision' is distinct from (rev+1)::text then raise exception 'award failed'; end if;
 if public.set_club_session_motm(c,z,d,winner,req,rev) is distinct from r then raise exception 'award replay failed'; end if;
 other:=v_played[1];
 begin perform public.set_club_session_motm(c,z,d,other,gen_random_uuid(),rev+1); raise exception 'reasonless correction accepted'; exception when invalid_parameter_value then if sqlerrm<>'REASON_REQUIRED' then raise; end if; end;
 perform public.set_club_session_motm(c,z,d,other,gen_random_uuid(),rev+1,'Correct session award');
 if not exists(select 1 from public.competition_session_motm where competition_id=z and participant_id=other) then raise exception 'award correction missing'; end if;
 r:=public.finalize_club_match(c,z,f2,gen_random_uuid(),3,'REOPEN',p_reason=>'Correct second fixture');
 if exists(select 1 from public.competition_session_motm where competition_id=z) or r#>>'{previous,session_motm,participant_id}' is distinct from other::text then raise exception 'session award invalidation/audit failed'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.set_club_session_motm(uuid,uuid,date,uuid,uuid,bigint,text)','EXECUTE') or has_table_privilege('authenticated','public.competition_session_motm','INSERT') then raise exception 'session grant leak'; end if;
end $$;
select 'PASS: fixture replacement and session MOTM with audited reopen invalidation' as result;
rollback;