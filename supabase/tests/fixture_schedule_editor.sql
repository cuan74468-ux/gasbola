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
-- Custom season schedule: pristine edit, immutable history and award invalidation.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; f1 uuid; f2 uuid; f3 uuid:=gen_random_uuid(); f4 uuid:=gen_random_uuid(); h uuid; aw uuid; d date:=(now() at time zone 'Asia/Jakarta')::date; t1 timestamptz; t2 timestamptz; rev bigint; req uuid:=gen_random_uuid(); remreq uuid:=gen_random_uuid(); r jsonb; v_played uuid[]; begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Custom schedule',d,d+7,20,false);
 perform public.save_club_season_plan(c,s,gen_random_uuid(),0,2,20,2,'',1,jsonb_build_array(jsonb_build_object('date',d+1,'time','18:00'),jsonb_build_object('date',d+2,'time','18:00')),'Arena');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'ADD',1,'Enroll');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'ADD',2,'Enroll');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',3,'Enroll');
 perform public.generate_club_competition(c,s,null,z,gen_random_uuid(),4);
 select id,starts_at,home_team_id,away_team_id into f1,t1,h,aw from public.match_fixtures where competition_id=z and fixture_number=1;
 select id,starts_at into f2,t2 from public.match_fixtures where competition_id=z and fixture_number=2;
 select revision into rev from public.club_competitions where id=z;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'RESCHEDULE',f1,t2,p_reason=>'Collision'); raise exception 'collision accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_CONFLICT' then raise; end if; end;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'RESCHEDULE',f1,(((d+1)+time '23:50') at time zone 'Asia/Jakarta'),p_reason=>'Midnight'); raise exception 'midnight accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_SLOT' then raise; end if; end;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'RESCHEDULE',f1,t1+interval '8 days',p_reason=>'Outside season'); raise exception 'outside season accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_SLOT' then raise; end if; end;
 r:=public.edit_club_fixture_schedule(c,z,req,rev,'SWAP',f1,p_other=>f2,p_reason=>'Swap dates');
 if r->>'revision' is distinct from (rev+1)::text or not exists(select 1 from public.match_fixtures where id=f1 and starts_at=t2 and revision=1) or not exists(select 1 from public.match_fixtures where id=f2 and starts_at=t1 and revision=1) then raise exception 'swap failed'; end if;
 if public.edit_club_fixture_schedule(c,z,req,rev,'SWAP',f1,p_other=>f2,p_reason=>'Swap dates') is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'SWAP',f1,p_other=>f2,p_reason=>'Stale swap'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev+1,'ADD',f3,t2+interval '20 minutes',p_home=>h,p_away=>aw,p_reason=>'Extra game');
 if not exists(select 1 from public.match_fixtures where id=f3 and fixture_number=3) or (select count(*) from public.fixture_participants where fixture_id=f3)<>3 then raise exception 'add fixture failed'; end if;
 r:=public.edit_club_fixture_schedule(c,z,remreq,rev+2,'REMOVE',f3,p_reason=>'No longer needed');
 if r#>>'{previous,fixture,id}' is distinct from f3::text or jsonb_array_length(r#>'{previous,participants}')<>3 or exists(select 1 from public.match_fixtures where id=f3) then raise exception 'remove audit failed'; end if;
 if public.edit_club_fixture_schedule(c,z,remreq,rev+2,'REMOVE',f3,p_reason=>'No longer needed') is distinct from r then raise exception 'remove replay failed'; end if;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev+3,'ADD',f3,t2+interval '20 minutes',p_home=>h,p_away=>aw,p_reason=>'Reuse old ID'); raise exception 'removed ID reused'; exception when object_not_in_prerequisite_state then if sqlerrm<>'FIXTURE_EXISTS' then raise; end if; end;
 perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev+3,'ADD',f4,t2+interval '20 minutes',p_home=>h,p_away=>aw,p_reason=>'New game');
 if not exists(select 1 from public.match_fixtures where id=f4 and fixture_number=4) then raise exception 'sequence reused'; end if;
 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f2;
 perform public.finalize_club_match(c,z,f2,gen_random_uuid(),1,'FINISH',v_played);
 select revision into rev from public.club_competitions where id=z;
 perform public.set_club_session_motm(c,z,d+1,v_played[1],gen_random_uuid(),rev);
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev+1,'RESCHEDULE',f2,t1+interval '20 minutes',p_reason=>'Finished move'); raise exception 'finished moved'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 r:=public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev+1,'RESCHEDULE',f1,t1+interval '20 minutes',p_reason=>'Move to earlier date');
 if jsonb_array_length(r->'invalidated_awards')<>1 or exists(select 1 from public.competition_session_motm where competition_id=z and session_date=d+1) or not exists(select 1 from public.match_fixtures where id=f1 and starts_at=t1+interval '20 minutes' and revision=2) then raise exception 'reschedule award invalidation failed'; end if;
 perform public.manage_club_matchday(c,z,f4,gen_random_uuid(),0,'START');
 perform public.manage_club_matchday(c,z,f4,gen_random_uuid(),1,'RESET');
 select revision into rev from public.club_competitions where id=z;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'REMOVE',f4,p_reason=>'Started fixture'); raise exception 'started removed'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.edit_club_fixture_schedule('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',gen_random_uuid(),0,'REMOVE',gen_random_uuid(),p_reason=>'Unauthorized'); raise exception 'member accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.edit_club_fixture_schedule('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',gen_random_uuid(),0,'REMOVE',gen_random_uuid(),p_reason=>'Other club'); raise exception 'cross club accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.edit_club_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamptz,uuid,uuid,uuid,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Official agenda cannot add/remove fixtures or move a fixture outside its agenda day.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=10,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+4)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000004';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position) select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000002'; f uuid; h uuid; aw uuid; t timestamptz; rev bigint; begin
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 perform public.generate_club_competition(c,null,a,z,gen_random_uuid(),1);
 select id,home_team_id,away_team_id,starts_at into f,h,aw,t from public.match_fixtures where competition_id=z;
 select revision into rev from public.club_competitions where id=z;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'ADD',gen_random_uuid(),t+interval '20 minutes',p_home=>h,p_away=>aw,p_reason=>'Official add'); raise exception 'official add accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'REMOVE',f,p_reason=>'Official remove'); raise exception 'official remove accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'RESCHEDULE',f,t+interval '1 day',p_reason=>'Wrong day'); raise exception 'outside agenda accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_SLOT' then raise; end if; end;
 perform public.edit_club_fixture_schedule(c,z,gen_random_uuid(),rev,'RESCHEDULE',f,t+interval '20 minutes',p_reason=>'Same day');
 if not exists(select 1 from public.match_fixtures where id=f and starts_at=t+interval '20 minutes') then raise exception 'official reschedule failed'; end if;
end $$;
reset role;
select 'PASS: fixture schedule editor, custom add/remove, official format protection, collision, awards and access' as result;
rollback;