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
-- Seed a waiting player to verify reopen reconciliation with historical receipts.
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','WAITING','FW',1);
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status) values
('52000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000001','TRAINING',now()-interval '2 days','Synthetic venue',2,'CLOSED'),
('52000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Synthetic venue',2,'CANCELLED');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; p uuid:='42000000-0000-4000-8000-000000000001'; req uuid:='72000000-0000-4000-8000-000000000001'; r jsonb;
begin
 r:=public.set_agenda_state(c,a,'CLOSE',0,req);
 if r->>'status' is distinct from 'CLOSED' or r->>'revision' is distinct from '1' then raise exception 'close failed'; end if;
 if public.set_agenda_state(c,a,'CLOSE',0,req) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.set_agenda_state(c,a,'REOPEN',1,req); raise exception 'conflicting replay accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.set_agenda_state(c,a,'REOPEN',0,gen_random_uuid()); raise exception 'stale accepted'; exception when serialization_failure then if sqlerrm<>'STALE' then raise; end if; end;
 begin perform public.set_agenda_attendance(c,a,p,'PRESENT',-1,gen_random_uuid()); raise exception 'closed attendance accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_LOCKED' then raise; end if; end;
 r:=public.set_agenda_state(c,a,'REOPEN',1,'72000000-0000-4000-8000-000000000002');
 if r->>'status' is distinct from 'OPEN' or r->>'revision' is distinct from '2' then raise exception 'reopen failed'; end if;
 if not exists(select 1 from public.agenda_attendance where club_id=c and agenda_id=a and status='PRESENT' and wait_order is null and revision=1) then raise exception 'queue promotion failed'; end if;
 begin perform public.set_agenda_state(c,'52000000-0000-4000-8000-000000000005','REOPEN',0,gen_random_uuid()); raise exception 'past reopen accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.set_agenda_state(c,'52000000-0000-4000-8000-000000000006','REOPEN',0,gen_random_uuid()); raise exception 'cancelled reopen accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.set_agenda_state('22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002','CLOSE',0,gen_random_uuid()); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.set_agenda_state('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','CLOSE',2,gen_random_uuid()); raise exception 'member closed agenda'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests)<>2 or (select count(*) from gasbola_private.attendance_history)<>1 then raise exception 'receipt/history mismatch'; end if;
 if has_function_privilege('anon','public.set_agenda_state(uuid,uuid,text,bigint,uuid,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
select 'PASS: agenda close/reopen, stale, replay, attendance lock, queue, cross-club, member denial and receipt history' as result;
rollback;