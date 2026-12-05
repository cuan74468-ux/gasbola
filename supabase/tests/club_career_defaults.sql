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
-- External match result and corrections.
insert into auth.users(id,aud,role,email) values ('12000000-0000-4000-8000-000000000004','authenticated','authenticated','external-guest@example.invalid');
update public.club_agendas set kind='EXTERNAL_MATCH',opponent_name='Synthetic opponent',external_players_per_team=5,capacity=10,goalkeeper_capacity=null,guest_capacity=2,guest_open=true,starts_at=now()-interval '1 day' where id='52000000-0000-4000-8000-000000000001';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','PRESENT','GK'),
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','PRESENT','FW');
insert into public.agenda_guests(id,club_id,agenda_id,user_id,display_name,position,status) values
('62000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003','Approved guest','FW','APPROVED'),
('62000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000004','Pending guest','FW','PENDING');
update public.club_memberships set role='MATCH_ADMIN' where id='32000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb; begin
 r:=public.set_club_career_defaults(c,req,0,false,true);
 if r->>'revision' is distinct from '1' or r->>'goals' is distinct from 'false' then raise exception 'defaults failed'; end if;
 if public.set_club_career_defaults(c,req,0,false,true) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.set_club_career_defaults(c,gen_random_uuid(),0,true,false); raise exception 'stale accepted'; exception when serialization_failure then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.set_club_career_defaults('22000000-0000-4000-8000-000000000001',gen_random_uuid(),1,true,false); raise exception 'match admin defaults accepted'; exception when insufficient_privilege then null; end;
end $$;
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; gk uuid:='42000000-0000-4000-8000-000000000001'; fw uuid:='42000000-0000-4000-8000-000000000002'; guest uuid:='62000000-0000-4000-8000-000000000001'; data jsonb; req uuid:=gen_random_uuid(); r jsonb; begin
 data:=jsonb_build_array(jsonb_build_object('id',gk,'goals',0,'assists',1,'saves',3,'own_goals',0),jsonb_build_object('id',fw,'goals',1,'assists',0,'saves',0,'own_goals',0),jsonb_build_object('id',guest,'goals',1,'assists',1,'saves',0,'own_goals',0));
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),0,1,0,data); raise exception 'invalid total accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_TOTALS' then raise; end if; end;
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),0,2,1,data,fw,gk); raise exception 'conceding clean sheet accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_CLEAN_SHEET' then raise; end if; end;
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),0,2,0,jsonb_set(data,'{2,id}','"62000000-0000-4000-8000-000000000002"')); raise exception 'pending guest accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAYER' then raise; end if; end;
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),0,2,0,data||jsonb_build_array(data->0)); raise exception 'duplicate accepted'; exception when invalid_parameter_value then null; end;
 r:=public.record_club_external_match(c,a,req,0,3,0,data,fw,gk);
 if r->>'revision' is distinct from '1' or jsonb_array_length(r->'players')<>3 then raise exception 'record failed'; end if;
 if not exists(select 1 from public.club_player_statistics(c,null,gk) where played=1 and wins=1 and goals=0 and assists=1 and saves=3 and clean_sheets=1) or not exists(select 1 from public.club_player_statistics(c,null,fw) where played=1 and goals=0 and motm=1) then raise exception 'external career flags or awards failed'; end if;
 if exists(select 1 from public.club_player_statistics(c) where identity_id=guest) then raise exception 'guest counted as roster career'; end if;

 if public.record_club_external_match(c,a,req,0,3,0,data,fw,gk) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),1,2,0,data,fw,gk,true,true,'Correct'); raise exception 'nonowner correction'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; data jsonb; r jsonb; begin
 perform public.set_club_career_defaults(c,gen_random_uuid(),1,true,false);
 select jsonb_agg(jsonb_build_object('id',identity_id,'goals',goals,'assists',assists,'saves',saves,'own_goals',own_goals) order by identity_id) into data from public.external_match_players where agenda_id=a;
 begin perform public.record_club_external_match(c,a,gen_random_uuid(),1,2,0,data); raise exception 'reasonless correction'; exception when invalid_parameter_value then if sqlerrm<>'REASON_REQUIRED' then raise; end if; end;
 r:=public.record_club_external_match(c,a,gen_random_uuid(),1,2,1,data,p_reason=>'Correct score');
 if r->>'revision' is distinct from '2' or r#>>'{previous,result,score_for}' is distinct from '3' or jsonb_array_length(r#>'{previous,players}')<>3 then raise exception 'correction audit failed'; end if;
 if not exists(select 1 from public.club_player_statistics(c,null,'42000000-0000-4000-8000-000000000001') where played=1 and assists=1 and saves=3 and clean_sheets=0) or not exists(select 1 from public.club_player_statistics(c,null,'42000000-0000-4000-8000-000000000002') where played=1 and goals=0 and motm=0) then raise exception 'corrected career totals wrong'; end if;

end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from public.external_match_players where club_id='22000000-0000-4000-8000-000000000001') then raise exception 'cross club leaked'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.club_agendas where id='52000000-0000-4000-8000-000000000001' and status='CLOSED' and not guest_open) then raise exception 'source close failed'; end if;
 if (select count(*) from public.external_match_players)<>3 or (select count(*) from public.external_match_results)<>1 then raise exception 'duplicate result'; end if;
 if not exists(select 1 from gasbola_private.guest_status_history where guest_id='62000000-0000-4000-8000-000000000002' and new_status='REJECTED') then raise exception 'pending audit missing'; end if;
 if has_table_privilege('authenticated','public.external_match_players','INSERT') or has_function_privilege('anon','public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text)','EXECUTE') then raise exception 'grant leak'; end if;
end $$;
-- Mixed internal/external career totals must count each official match once.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=10,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000004';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000001'; f uuid; h uuid; v_played uuid[]; fw uuid:='42000000-0000-4000-8000-000000000002'; begin
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,20,1,'FRIENDLY',1);
 perform public.generate_club_competition(c,null,a,z,gen_random_uuid(),1);
 select id into f from public.match_fixtures where competition_id=z;
 select id into h from public.competition_participants where competition_id=z and player_id=fw;
 select array_agg(participant_id) into v_played from public.fixture_participants where fixture_id=f;
 perform public.manage_club_matchday(c,z,f,gen_random_uuid(),0,'ADD',gen_random_uuid(),'GOAL',h);
 perform public.finalize_club_match(c,z,f,gen_random_uuid(),1,'FINISH',v_played);
 if not exists(select 1 from public.match_fixtures where id=f and career_count_goals and not career_count_assists) then raise exception 'internal defaults wrong'; end if;
 perform public.set_club_career_defaults(c,gen_random_uuid(),2,false,true);
 perform public.finalize_club_match(c,z,f,gen_random_uuid(),2,'REOPEN',p_reason=>'Correct result');
 perform public.finalize_club_match(c,z,f,gen_random_uuid(),3,'FINISH',v_played);
 if not exists(select 1 from public.match_fixtures where id=f and career_count_goals and not career_count_assists) then raise exception 'refinalize flags changed'; end if;
 if not exists(select 1 from public.club_player_statistics(c,null,fw) where played=2 and goals=1 and wins=2) or not exists(select 1 from public.club_player_statistics(c,z,fw) where played=1 and goals=1 and wins=1) then raise exception 'mixed career or competition scope incorrect'; end if;
end $$;
reset role;
select 'PASS: career defaults, initial and correction inheritance, refinalization, access and replay' as result;
rollback;