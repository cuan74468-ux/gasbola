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
-- Stable manual identity, atomic add+RSVP and retirement.
insert into public.club_seasons(id,club_id,name,starts_on,ends_on,capacity) values
('82000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Synthetic season',current_date,current_date+7,20);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; p uuid:='92000000-0000-4000-8000-000000000001'; q uuid:='92000000-0000-4000-8000-000000000002'; req uuid:=gen_random_uuid(); r jsonb;
begin
 r:=public.manage_club_manual_roster(c,p,req,'ADD',-1,p_name=>'Same Name',p_position=>'FW',p_agenda=>a);
 if r->>'player_number' is distinct from '1' or r#>>'{attendance,status}' is distinct from 'PRESENT' then raise exception 'add/attendance failed'; end if;
 if public.manage_club_manual_roster(c,p,req,'ADD',-1,p_name=>'Same Name',p_position=>'FW',p_agenda=>a) is distinct from r then raise exception 'replay failed'; end if;
 r:=public.manage_club_manual_roster(c,q,gen_random_uuid(),'ADD',-1,p_name=>'Same Name',p_position=>'FW',p_agenda=>a);
 if r->>'player_number' is distinct from '2' or r#>>'{attendance,status}' is distinct from 'WAITING' then raise exception 'second identity/queue failed'; end if;
 begin perform public.manage_club_manual_roster(c,'92000000-0000-4000-8000-000000000003',gen_random_uuid(),'ADD',-1,p_name=>'Must rollback',p_position=>'FW',p_agenda=>'52000000-0000-4000-8000-000000000003'); raise exception 'closed add accepted'; exception when object_not_in_prerequisite_state then null; end;
 if exists(select 1 from public.club_players where id='92000000-0000-4000-8000-000000000003') then raise exception 'orphan player'; end if;
 r:=public.manage_club_manual_roster(c,p,gen_random_uuid(),'RENAME',0,p_name=>'Renamed player');
 if r->>'display_name' is distinct from 'Renamed player' or r->>'revision' is distinct from '1' then raise exception 'rename failed'; end if;
 perform public.manage_club_manual_roster(c,p,gen_random_uuid(),'IDENTITY',1,p_position=>'MF',p_jersey=>9);
 begin perform public.manage_club_manual_roster(c,q,gen_random_uuid(),'IDENTITY',0,p_position=>'FW',p_jersey=>9); raise exception 'duplicate jersey accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'JERSEY_TAKEN' then raise; end if; end;
 begin perform public.manage_club_manual_roster(c,p,gen_random_uuid(),'RENAME',0,p_name=>'Stale'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 begin perform public.manage_club_manual_roster(c,'42000000-0000-4000-8000-000000000002',gen_random_uuid(),'RENAME',0,p_name=>'Account hijack'); raise exception 'linked rename accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.season_entries(club_id,season_id,player_id,position,entry_order) values
('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001','MF',1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; p uuid:='92000000-0000-4000-8000-000000000001'; q uuid:='92000000-0000-4000-8000-000000000002'; r jsonb;
begin
 r:=public.manage_club_manual_roster(c,p,gen_random_uuid(),'RETIRE',2,p_reason=>'No longer active');
 if r->>'status' is distinct from 'INACTIVE' or r->>'affected_agendas' is distinct from '1' then raise exception 'retire failed'; end if;
 if not exists(select 1 from public.agenda_attendance where player_id=q and status='PRESENT') or not exists(select 1 from public.agenda_attendance where player_id=p and status='ABSENT') then raise exception 'queue retirement failed'; end if;
 if not exists(select 1 from public.season_entries where player_id=p and status='WITHDRAWN') then raise exception 'season history lost'; end if;
 perform public.manage_club_manual_roster(c,q,gen_random_uuid(),'IDENTITY',0,p_position=>'FW',p_jersey=>9);
 begin perform public.manage_club_manual_roster(c,p,gen_random_uuid(),'REACTIVATE',3,p_reason=>'Returned'); raise exception 'duplicate reactivation accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'JERSEY_TAKEN' then raise; end if; end;
 perform public.manage_club_manual_roster(c,q,gen_random_uuid(),'IDENTITY',1,p_position=>'FW',p_jersey=>10);
 r:=public.manage_club_manual_roster(c,p,gen_random_uuid(),'REACTIVATE',3,p_reason=>'Returned');
 if r->>'status' is distinct from 'APPROVED' or r->>'player_number' is distinct from '1' then raise exception 'reactivate failed'; end if;
 if not exists(select 1 from public.agenda_attendance where player_id=p and status='ABSENT') then raise exception 'reactivate resurrected RSVP'; end if;
 begin perform public.manage_club_manual_roster('22000000-0000-4000-8000-000000000002',gen_random_uuid(),gen_random_uuid(),'ADD',-1,p_name=>'Forbidden',p_position=>'FW'); raise exception 'cross-club add accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.manage_club_manual_roster('22000000-0000-4000-8000-000000000001',gen_random_uuid(),gen_random_uuid(),'ADD',-1,p_name=>'Forbidden',p_position=>'FW'); raise exception 'member add accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text)','EXECUTE') then raise exception 'anon grant'; end if;
 if (select count(*) from public.club_players where id in ('92000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000002'))<>2 then raise exception 'identity lost'; end if;
 if (select count(*) from gasbola_private.attendance_history where reason='ROSTER_RETIRED')<>1 then raise exception 'retirement history missing'; end if;
end $$;
-- Re-retirement after reactivation must not advance a season already withdrawn.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 perform public.manage_club_manual_roster('22000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000001',gen_random_uuid(),'RETIRE',4,p_reason=>'Second retirement');
end $$;
reset role;
do $$ begin
 if (select revision from public.club_seasons where id='82000000-0000-4000-8000-000000000001')<>1 then raise exception 'unaffected season revision changed'; end if;
end $$;
select 'PASS: manual roster stable identity, atomic RSVP, retirement and season revision precision' as result;
rollback;