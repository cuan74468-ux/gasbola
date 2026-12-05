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
-- Season absence and lifecycle tests; all changes rollback.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; gk uuid:='42000000-0000-4000-8000-000000000001'; fw uuid:='42000000-0000-4000-8000-000000000002'; sub uuid:='42000000-0000-4000-8000-000000000003'; d date:=(now() at time zone 'Asia/Jakarta')::date; req uuid:=gen_random_uuid(); r jsonb;
begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Synthetic season',d,d+7,2,true,d,d+3,1);
 perform public.manage_club_season_entry(c,s,gk,gen_random_uuid(),'JOIN',0);
 perform public.manage_club_season_entry(c,s,fw,gen_random_uuid(),'ADD',1,'Admin add');
 begin perform public.manage_club_season_absence(c,s,gk,gen_random_uuid(),2,'ABSENCE',sub,'Invalid GK replacement'); raise exception 'invalid quota replacement accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_POSITION_FULL' then raise; end if; end;
 if not exists(select 1 from public.season_entries where season_id=s and player_id=gk and status='ACTIVE') then raise exception 'failed replacement lost original'; end if;
 r:=public.manage_club_season_absence(c,s,fw,req,2,'ABSENCE',null,'Unavailable');
 if r->>'status' is distinct from 'ABSENT' or r->>'revision' is distinct from '3' then raise exception 'absence failed'; end if;
 if public.manage_club_season_absence(c,s,fw,req,2,'ABSENCE',null,'Unavailable') is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.manage_club_season_absence(c,s,fw,req,2,'ABSENCE',null,'Other reason'); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 r:=public.manage_club_season_absence(c,s,fw,gen_random_uuid(),3,'RESTORE',null,'Returned');
 if r->>'status' is distinct from 'ACTIVE' or r->>'revision' is distinct from '4' then raise exception 'restore failed'; end if;
 r:=public.manage_club_season_absence(c,s,fw,gen_random_uuid(),4,'ABSENCE',sub,'Replace unavailable');
 if r->>'status' is distinct from 'REPLACED' or r->>'replacement_player_id' is distinct from sub::text or r->>'revision' is distinct from '5' then raise exception 'atomic replacement failed'; end if;
 begin perform public.manage_club_season_absence(c,s,fw,gen_random_uuid(),5,'RESTORE',null,'Cannot restore'); raise exception 'replaced restore accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.set_club_season_state(c,s,gen_random_uuid(),4,'CLOSE'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 perform public.set_club_season_state(c,s,gen_random_uuid(),5,'CLOSE');
 perform public.set_club_season_state(c,s,gen_random_uuid(),6,'REOPEN');
 begin perform public.set_club_season_state(c,s,gen_random_uuid(),7,'CANCEL',''); raise exception 'missing reason accepted'; exception when invalid_parameter_value then null; end;
 r:=public.set_club_season_state(c,s,gen_random_uuid(),7,'CANCEL','Venue unavailable');
 if r->>'cancelled_at' is null or r->>'registration_open' is distinct from 'false' then raise exception 'cancel failed'; end if;
 perform public.set_club_season_state(c,s,gen_random_uuid(),8,'ARCHIVE','Keep history');
 r:=public.set_club_season_state(c,s,gen_random_uuid(),9,'UNARCHIVE','Restore for review');
 if r->>'cancelled_at' is not null or r->>'archived_at' is not null or r->>'registration_open' is distinct from 'false' then raise exception 'unarchive failed'; end if;
 if (select count(*) from public.season_entries where season_id=s)<>3 then raise exception 'history lost'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.set_club_season_state('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',gen_random_uuid(),10,'CANCEL','Unauthorized'); raise exception 'member cancel accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.club_competitions(id,club_id,season_id,name,format,duration_minutes,legs) values('83000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Synthetic competition','FRIENDLY',20,1);
insert into public.competition_teams(id,club_id,competition_id,label,color) values
('84000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001','Red','#ff0000'),
('84000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001','Blue','#0000ff');
insert into public.match_fixtures(id,club_id,competition_id,home_team_id,away_team_id,starts_at,status) values
('85000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000002',now()+interval '1 day','SCHEDULED');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; begin
 begin perform public.set_club_season_state(c,s,gen_random_uuid(),10,'ARCHIVE','Not finished'); raise exception 'unfinished archive accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.manage_club_season_absence(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),10,'ABSENCE',null,'Locked'); raise exception 'competition absence accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
update public.match_fixtures set status='FINISHED',home_score=2,away_score=1 where id='85000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; r jsonb; begin
 r:=public.set_club_season_state(c,s,gen_random_uuid(),10,'ARCHIVE','Completed season');
 if r->>'completed_competition' is distinct from 'true' or r->>'cancelled_at' is not null or r->>'archived_at' is null then raise exception 'completed archive failed'; end if;
 perform public.set_club_season_state(c,s,gen_random_uuid(),11,'UNARCHIVE','Historical review');
 begin perform public.set_club_season_state(c,s,gen_random_uuid(),12,'REOPEN'); raise exception 'completed reopen accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.match_fixtures where id='85000000-0000-4000-8000-000000000001' and home_score=2 and away_score=1) then raise exception 'score lost'; end if;
 if has_function_privilege('anon','public.set_club_season_state(uuid,uuid,uuid,bigint,text,text)','EXECUTE') or has_function_privilege('anon','public.manage_club_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Separate replacement after absence, with closed registration and cross-club denial.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000002'; d date:=(now() at time zone 'Asia/Jakarta')::date; fw uuid:='42000000-0000-4000-8000-000000000002'; sub uuid:='42000000-0000-4000-8000-000000000003'; r jsonb; begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Second season',d,d+7,2,false);
 perform public.manage_club_season_entry(c,s,fw,gen_random_uuid(),'ADD',0,'Admin registration');
 perform public.manage_club_season_absence(c,s,fw,gen_random_uuid(),1,'ABSENCE',null,'Unavailable');
 begin perform public.manage_club_season_absence(c,s,fw,gen_random_uuid(),2,'REPLACE','42000000-0000-4000-8000-000000000004','Cross-club substitute'); raise exception 'cross-club replacement accepted'; exception when insufficient_privilege then null; end;
 r:=public.manage_club_season_absence(c,s,fw,gen_random_uuid(),2,'REPLACE',sub,'Replacement approved');
 if r->>'status' is distinct from 'REPLACED' or r->>'revision' is distinct from '3' then raise exception 'separate replacement failed'; end if;
end $$;
reset role;
select 'PASS: season lifecycle, absence, both replacement paths, rollback and completed archive' as result;
rollback;