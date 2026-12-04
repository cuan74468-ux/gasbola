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
-- Season core and enrollment regression; synthetic data only.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); d date:=(now() at time zone 'Asia/Jakarta')::date; r jsonb;
begin
 r:=public.save_club_season(c,s,req,-1,'Synthetic season',d,d+7,2,true,d,d+3,1);
 if r->>'revision' is distinct from '0' or r->>'registration_open' is distinct from 'true' then raise exception 'create failed'; end if;
 if public.save_club_season(c,s,req,-1,'Synthetic season',d,d+7,2,true,d,d+3,1) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.save_club_season(c,s,req,-1,'Different',d,d+7,2,true,d,d+3,1); raise exception 'conflicting replay'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.save_club_season(c,gen_random_uuid(),gen_random_uuid(),-1,'Second',d,d+7,2,true); raise exception 'second open season accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'OTHER_SEASON_OPEN' then raise; end if; end;
 r:=public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'JOIN',0);
 if r->>'status' is distinct from 'ACTIVE' or r->>'entry_order' is distinct from '1' then raise exception 'GK join failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; r jsonb; begin
 begin perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'JOIN',1); raise exception 'other player enrollment'; exception when insufficient_privilege then null; end;
 r:=public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'JOIN',1);
 if r->>'revision' is distinct from '2' then raise exception 'member join failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; d date:=(now() at time zone 'Asia/Jakarta')::date; begin
 begin perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',2,'Admin add'); raise exception 'over capacity'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_FULL' then raise; end if; end;
 begin perform public.save_club_season(c,s,gen_random_uuid(),2,'Season',d,d+7,3,true,d,d+4,1,'Change window'); raise exception 'window change accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'ADMISSION_LOCKED' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; r jsonb; begin
 r:=public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'LEAVE',2);
 if r->>'status' is distinct from 'WITHDRAWN' then raise exception 'leave failed'; end if;
 r:=public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'JOIN',3);
 if r->>'entry_order' is distinct from '3' then raise exception 'rejoin order failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; d date:=(now() at time zone 'Asia/Jakarta')::date; begin
 perform public.save_club_season(c,s,gen_random_uuid(),4,'Expanded season',d,d+7,3,false,d,d+3,1,'Close registration');
 perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',5,'Admin add after closure');
 begin perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'LEAVE',6); raise exception 'closed leave accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_WINDOW' then raise; end if; end;
 begin perform public.save_club_season(c,s,gen_random_uuid(),6,'Too small',d,d+7,2,false,d,d+3,1,'Reduce capacity'); raise exception 'shrink accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_FULL' then raise; end if; end;
 begin perform public.save_club_season(c,s,gen_random_uuid(),5,'Stale',d,d+7,3,false,d,d+3,1,'Stale edit'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 begin perform public.save_club_season('22000000-0000-4000-8000-000000000002',gen_random_uuid(),gen_random_uuid(),-1,'Forbidden',d,d+7,2,false); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.club_competitions(club_id,season_id,name,format,duration_minutes,legs) values('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Synthetic competition','FRIENDLY',20,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; d date:=(now() at time zone 'Asia/Jakarta')::date; begin
 begin perform public.save_club_season(c,s,gen_random_uuid(),6,'Locked',d,d+7,3,false,d,d+3,1,'Edit locked'); raise exception 'competition edit accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.season_entries where season_id='82000000-0000-4000-8000-000000000001' and status='ACTIVE')<>3 then raise exception 'entry count wrong'; end if;
 if has_function_privilege('anon','public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text)','EXECUTE') or has_function_privilege('anon','public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Atomic roster+season enrollment and reserved keeper slots.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000002'; d date:=(now() at time zone 'Asia/Jakarta')::date; p uuid:='92000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb; begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'Future registration',d,d+7,3,true,d+1,d+3,1);
 begin perform public.manage_club_season_entry(c,s,'42000000-0000-4000-8000-000000000001',gen_random_uuid(),'JOIN',0); raise exception 'early join accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_WINDOW' then raise; end if; end;
 r:=public.add_manual_player_to_club_season(c,s,p,req,0,'Synthetic GK','GK','Admin registration');
 if r#>>'{entry,status}' is distinct from 'ACTIVE' or r#>>'{player,player_id}' is distinct from p::text then raise exception 'atomic add failed'; end if;
 if public.add_manual_player_to_club_season(c,s,p,req,0,'Synthetic GK','GK','Admin registration') is distinct from r then raise exception 'atomic replay failed'; end if;
 begin perform public.add_manual_player_to_club_season(c,s,'92000000-0000-4000-8000-000000000002',gen_random_uuid(),1,'Second GK','GK','Quota test'); raise exception 'GK over quota'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SEASON_POSITION_FULL' then raise; end if; end;
 if exists(select 1 from public.club_players where id='92000000-0000-4000-8000-000000000002') then raise exception 'orphan roster after quota failure'; end if;
 r:=public.add_manual_player_to_club_season(c,s,'92000000-0000-4000-8000-000000000003',gen_random_uuid(),1,'Synthetic FW','FW','Admin registration');
 if r#>>'{player,player_number}' is distinct from '2' or r#>>'{entry,revision}' is distinct from '2' then raise exception 'failed request consumed number or revision'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.add_manual_player_to_club_season('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000002',gen_random_uuid(),gen_random_uuid(),2,'Unauthorized','FW','Denied'); raise exception 'member add accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text)','EXECUTE') then raise exception 'anon grant'; end if;
 if (select count(*) from public.season_entries where season_id='82000000-0000-4000-8000-000000000002' and status='ACTIVE')<>2 then raise exception 'atomic entry count'; end if;
end $$;
select 'PASS: season core, enrollment, reserved GK, registration window and atomic manual add' as result;
rollback;