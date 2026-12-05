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
-- Verify cancellation and archive do not erase people or historical records.
insert into auth.users(id,aud,role,email) values
('12000000-0000-4000-8000-000000000004','authenticated','authenticated','gasbola-archive-d@example.invalid');
insert into public.agenda_guests(id,club_id,agenda_id,user_id,display_name,position,status) values
('62000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003','Approved Guest','FW','APPROVED'),
('62000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000004','Pending Guest','FW','PENDING');
update public.club_agendas set guest_open=true,guest_capacity=1 where id='52000000-0000-4000-8000-000000000001';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','PRESENT','GK',null),
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','WAITING','FW',1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb;
begin
 begin perform public.set_agenda_state(c,a,'CANCEL',0,gen_random_uuid(),''); raise exception 'empty reason accepted'; exception when invalid_parameter_value then null; end;
 r:=public.set_agenda_state(c,a,'CANCEL',0,req,'Venue unavailable');
 if r->>'status' is distinct from 'CANCELLED' or r->>'revision' is distinct from '1' or r->>'cancelled_guests' is distinct from '2' then raise exception 'cancel failed'; end if;
 if public.set_agenda_state(c,a,'CANCEL',0,req,'Venue unavailable') is distinct from r then raise exception 'cancel replay failed'; end if;
 begin perform public.set_agenda_state(c,a,'CANCEL',0,req,'Other reason'); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 if exists(select 1 from public.club_agendas where id=a and guest_open) or (select count(*) from public.agenda_guests where agenda_id=a and status='CANCELLED' and revision=1)<>2 then raise exception 'guest cancellation failed'; end if;
 begin perform public.set_agenda_state(c,a,'ARCHIVE',0,gen_random_uuid(),'Keep history'); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 r:=public.set_agenda_state(c,a,'ARCHIVE',1,gen_random_uuid(),'Keep history');
 if r->>'archived_at' is null or r->>'revision' is distinct from '2' or r->>'cancelled_guests' is distinct from '0' then raise exception 'archive failed'; end if;
 begin perform public.set_agenda_state(c,a,'REOPEN',2,gen_random_uuid()); raise exception 'archived reopen accepted'; exception when object_not_in_prerequisite_state then null; end;
 r:=public.set_agenda_state(c,a,'RESTORE',2,gen_random_uuid(),'Restore for review');
 if r->>'archived_at' is not null or r->>'status' is distinct from 'CANCELLED' or r->>'revision' is distinct from '3' then raise exception 'restore reopened agenda'; end if;
 begin perform public.set_agenda_state(c,a,'REOPEN',3,gen_random_uuid()); raise exception 'cancelled reopen accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.set_agenda_state(c,a,'RESTORE',3,gen_random_uuid(),'Again'); raise exception 'unarchived restore accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.set_agenda_state('22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002','CANCEL',0,gen_random_uuid(),'Forbidden test'); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
 r:=public.set_agenda_state(c,'52000000-0000-4000-8000-000000000004','ARCHIVE',0,gen_random_uuid(),'Archive directly');
 if r->>'status' is distinct from 'CANCELLED' or r->>'archived_at' is null then raise exception 'direct archive failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.set_agenda_state('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000003','CANCEL',0,gen_random_uuid(),'Member test'); raise exception 'member cancel accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.club_competitions(club_id,agenda_id,name,format,duration_minutes,legs) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000003','Synthetic competition','FRIENDLY',20,1);
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status,opponent_name,external_players_per_team) values
('52000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000001','EXTERNAL_MATCH',now()+interval '2 days','Synthetic venue',10,'CLOSED','Synthetic rival',5);
insert into public.external_match_results(club_id,agenda_id,score_for,score_against) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005',2,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; begin
 begin perform public.set_agenda_state(c,'52000000-0000-4000-8000-000000000003','ARCHIVE',0,gen_random_uuid(),'Linked competition'); raise exception 'competition archive accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
 begin perform public.set_agenda_state(c,'52000000-0000-4000-8000-000000000005','CANCEL',0,gen_random_uuid(),'External result'); raise exception 'result cancellation accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.agenda_attendance where agenda_id='52000000-0000-4000-8000-000000000001' and status in ('PRESENT','WAITING'))<>2 then raise exception 'roster history changed'; end if;
 if (select count(*) from gasbola_private.guest_status_history where action='CANCEL' and new_status='CANCELLED' and previous_status in ('PENDING','APPROVED'))<>2 then raise exception 'guest history missing'; end if;
 if (select count(*) from gasbola_private.attendance_requests)<>4 then raise exception 'receipt mismatch'; end if;
 if not exists(select 1 from gasbola_private.attendance_requests where payload->>'reason'='Venue unavailable' and payload->>'action'='CANCEL') then raise exception 'cancel reason lost'; end if;
 if has_table_privilege('authenticated','gasbola_private.guest_status_history','SELECT') or has_table_privilege('anon','gasbola_private.guest_status_history','SELECT') then raise exception 'audit exposed'; end if;
end $$;
select 'PASS: cancel/archive/restore, guest audit, preserved roster and locked results' as result;
rollback;