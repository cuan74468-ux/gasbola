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
-- Finalization integrates the actual competition and match event RPCs.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; h uuid; hg uuid; ag uuid; aw uuid; v_played uuid[]; r jsonb; req uuid:=gen_random_uuid(); goal uuid:=gen_random_uuid(); begin
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 perform public.generate_club_competition(c,null,a,z,gen_random_uuid(),1);
 select id into f from public.match_fixtures where competition_id=z;
 select cp.id into h from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f and cp.position<>'GK' limit 1;
 select cp.id into hg from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f and cp.position='GK' limit 1;
 select cp.id into ag from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f and cp.position='GK' limit 1;
 select cp.id into aw from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f and cp.position<>'GK' limit 1;
 v_played:=array[h,hg,ag,aw];
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),0,'START');
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),1,'ADD',goal,'GOAL',h,hg,2);
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',array[h,aw],null,'{}',true,true); raise exception 'missing assist accepted'; exception when invalid_parameter_value then if sqlerrm<>'EVENT_OR_MOTM_NOT_PLAYED' then raise; end if; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',array[h,hg],null,'{}',true,true); raise exception 'one team accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAYED' then raise; end if; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',array[h,h,aw],null,'{}',true,true); raise exception 'duplicate accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',v_played,gen_random_uuid(),'{}',true,true); raise exception 'invalid motm accepted'; exception when invalid_parameter_value then if sqlerrm<>'EVENT_OR_MOTM_NOT_PLAYED' then raise; end if; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',v_played,h,array[ag],true,true); raise exception 'conceding GK clean sheet'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_CLEAN_SHEET' then raise; end if; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'FINISH',v_played,h,array[h],true,true); raise exception 'nonGK clean sheet'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_CLEAN_SHEET' then raise; end if; end;
 r:=public.finalize_club_match(c,z,f,req,2,'FINISH',v_played,h,array[hg],false,true);
 if r->>'status' is distinct from 'FINISHED' or r->>'revision' is distinct from '3' or r->>'home_score' is distinct from '1' or r->>'away_score' is distinct from '0' or r->>'finalized_at' is null then raise exception 'finish failed'; end if;
 if public.finalize_club_match(c,z,f,req,2,'FINISH',array[aw,ag,hg,h],h,array[hg],false,true) is distinct from r then raise exception 'canonical replay failed'; end if;
 if (select count(*) from public.fixture_participants where fixture_id=f and played)<>4 or not exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=hg and clean_sheet) or not exists(select 1 from public.fixture_participants where fixture_id=f and participant_id=h and motm) then raise exception 'awards missing'; end if;
 if not exists(select 1 from public.match_fixtures where id=f and not career_count_goals and career_count_assists and clock_end_at is null) then raise exception 'flags/clock missing'; end if;
 -- One finished fixture: team standings, goals and career counting diverge deliberately.
 if not exists(select 1 from public.club_competition_standings(c,z) where ranking=1 and points=3 and won=1 and goal_difference=1 and goals_for=1) or not exists(select 1 from public.club_competition_standings(c,z) where ranking=2 and lost=1 and points=0 and goals_against=1) then raise exception 'standings incorrect'; end if;
 if not exists(select 1 from public.club_player_statistics(c,z) where identity_id=h and played=1 and goals=1 and motm=1 and wins=1) then raise exception 'competition goal/MOTM incorrect'; end if;
 if not exists(select 1 from public.club_player_statistics(c,z) where identity_id=hg and assists=1 and clean_sheets=1 and played=1) then raise exception 'keeper/assist incorrect'; end if;
 if not exists(select 1 from public.club_player_statistics(c,null,(select cp.player_id from public.competition_participants cp where cp.id=h)) where goals=0 and played=1 and motm=1) then raise exception 'career goal exclusion incorrect'; end if;
 if not exists(select 1 from public.club_player_statistics(c,null,(select cp.player_id from public.competition_participants cp where cp.id=hg)) where assists=1 and clean_sheets=1) then raise exception 'career assists incorrect'; end if;
 if (select count(*) from public.club_player_statistics(c,z,null,1,0))<>1 then raise exception 'pagination incorrect'; end if;

 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),3,'REOPEN'); raise exception 'reasonless reopen accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'REOPEN',p_reason=>'Stale correction'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
end $$;
reset role;
select set_config('test.fixture_id',(select id::text from public.match_fixtures where competition_id='83000000-0000-4000-8000-000000000001'),true);
update public.club_memberships set role='MATCH_ADMIN' where club_id='22000000-0000-4000-8000-000000000001' and user_id='12000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.finalize_club_match('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,gen_random_uuid(),3,'REOPEN',p_reason=>'Not owner'); raise exception 'match admin reopen accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.finalize_club_match('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001',current_setting('test.fixture_id')::uuid,gen_random_uuid(),3,'REOPEN',p_reason=>'Other club'); raise exception 'cross-club reopen accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid:=current_setting('test.fixture_id')::uuid; r jsonb; v_played uuid[]; begin
 r:=public.finalize_club_match(c,z,f,gen_random_uuid(),3,'REOPEN',p_reason=>'Correct official result');
 if r->>'status' is distinct from 'SCHEDULED' or r->>'revision' is distinct from '4' or jsonb_array_length(r#>'{previous,played}')<>4 or r#>>'{previous,fixture,home_score}' is distinct from '1' then raise exception 'reopen/audit failed'; end if;
 if exists(select 1 from public.fixture_participants where fixture_id=f and (played or motm or clean_sheet)) or (select count(*) from public.match_events where fixture_id=f and voided_at is null)<>1 then raise exception 'reopen participation/event history'; end if;
 if exists(select 1 from public.club_competition_standings(c,z) where played<>0 or points<>0) or exists(select 1 from public.club_player_statistics(c,z) where played<>0 or goals<>0 or assists<>0 or motm<>0 or clean_sheets<>0) then raise exception 'reopened match counted'; end if;

 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f;
 r:=public.finalize_club_match(c,z,f,gen_random_uuid(),4,'FINISH',v_played,null,'{}',true,true);
 if r->>'status' is distinct from 'FINISHED' or r->>'home_score' is distinct from '1' or r->>'revision' is distinct from '5' then raise exception 'refinalize failed'; end if;
 if (select sum(goals) from public.club_player_statistics(c))<>1 or (select sum(assists) from public.club_player_statistics(c))<>1 or (select sum(played) from public.club_player_statistics(c))<>4 then raise exception 'refinalized career incorrect'; end if;

end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests where payload->>'action'='MATCH_REOPEN')<>1 then raise exception 'audit missing'; end if;
 if has_function_privilege('anon','public.finalize_club_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- A second official match shares stable player identity, including save, own goal and voided goal.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=10,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+2)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000001';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position) select club_id,'52000000-0000-4000-8000-000000000001',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; z uuid:='83000000-0000-4000-8000-000000000002'; f uuid; h uuid; aw uuid; ev uuid:=gen_random_uuid(); v_played uuid[]; begin
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 perform public.generate_club_competition(c,null,a,z,gen_random_uuid(),1);
 select id into f from public.match_fixtures where competition_id=z;
 select cp.id into h from public.competition_participants cp join public.match_fixtures mf on mf.home_team_id=cp.team_id where mf.id=f limit 1;
 select cp.id into aw from public.competition_participants cp join public.match_fixtures mf on mf.away_team_id=cp.team_id where mf.id=f limit 1;
 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f;
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),0,'ADD',gen_random_uuid(),'OWN_GOAL',h);
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),1,'ADD',gen_random_uuid(),'GOAL',h);
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),2,'ADD',gen_random_uuid(),'SAVE',aw);
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),3,'ADD',ev,'GOAL',aw);
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),4,'VOID',ev,p_reason=>'Invalid goal');
 perform public.finalize_club_match(c,z,f,gen_random_uuid(),5,'FINISH',v_played,null,'{}',true,false);
 if (select count(*) from public.club_competition_standings(c,z) where drawn=1 and points=1 and goal_difference=0)<>2 then raise exception 'draw standings wrong'; end if;
 if (select sum(goals) from public.club_player_statistics(c,z))<>1 or (select sum(own_goals) from public.club_player_statistics(c,z))<>1 or (select sum(saves) from public.club_player_statistics(c,z))<>1 then raise exception 'event totals wrong'; end if;
 if (select count(*) from public.club_player_statistics(c) where played=2)<>4 or (select sum(goals) from public.club_player_statistics(c))<>2 or (select sum(own_goals) from public.club_player_statistics(c))<>1 or (select sum(saves) from public.club_player_statistics(c))<>1 then raise exception 'career aggregation wrong'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.club_competition_standings('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000002'))<>2 then raise exception 'member read denied'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.club_competition_standings('22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000002'); raise exception 'cross-club standings accepted'; exception when insufficient_privilege then null; end;
 begin perform public.club_player_statistics('22000000-0000-4000-8000-000000000001'); raise exception 'cross-club career accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.club_competition_standings(uuid,uuid)','EXECUTE') or has_function_privilege('anon','public.club_player_statistics(uuid,uuid,uuid,integer,integer)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
select 'PASS: official standings, competition and career statistics, reopen/refinalize, draw, void and stable identity' as result;
rollback;