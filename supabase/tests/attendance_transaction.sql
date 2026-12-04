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
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; p1 uuid:='42000000-0000-4000-8000-000000000001'; p2 uuid:='42000000-0000-4000-8000-000000000002'; p3 uuid:='42000000-0000-4000-8000-000000000003'; r jsonb; replay jsonb; req uuid:='62000000-0000-4000-8000-000000000001';
begin
 r:=public.set_agenda_attendance(c,a,p1,'PRESENT',-1,req); if r->>'status'<>'PRESENT' then raise exception 'owner self failed'; end if;
 replay:=public.set_agenda_attendance(c,a,p1,'PRESENT',-1,req); if replay is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.set_agenda_attendance(c,a,p1,'ABSENT',0,req); raise exception 'conflicting request accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 r:=public.set_agenda_attendance(c,a,p2,'PRESENT',-1,'62000000-0000-4000-8000-000000000002','admin check'); if r->>'status'<>'PRESENT' then raise exception 'admin present failed'; end if;
 r:=public.set_agenda_attendance(c,a,p3,'PRESENT',-1,'62000000-0000-4000-8000-000000000003','admin check'); if r->>'status'<>'WAITING' then raise exception 'queue failed'; end if;
 begin perform public.set_agenda_attendance(c,a,p2,'ABSENT',-1,'62000000-0000-4000-8000-000000000004','admin check'); raise exception 'stale accepted'; exception when serialization_failure then if sqlerrm<>'STALE' then raise; end if; end;
 r:=public.set_agenda_attendance(c,a,p2,'ABSENT',0,'62000000-0000-4000-8000-000000000005','admin check'); if r->>'status'<>'ABSENT' then raise exception 'absent failed'; end if;
 if not exists(select 1 from public.agenda_attendance where club_id=c and agenda_id=a and player_id=p3 and status='PRESENT' and revision=1 and wait_order is null) then raise exception 'promotion failed'; end if;
 if (select count(*) from public.agenda_attendance where club_id=c and agenda_id=a and status='PRESENT')<>2 then raise exception 'capacity failed'; end if;
 begin perform public.set_agenda_attendance('22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002','42000000-0000-4000-8000-000000000004','PRESENT',-1,'62000000-0000-4000-8000-000000000006'); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
 begin perform public.set_agenda_attendance(c,'52000000-0000-4000-8000-000000000003',p1,'PRESENT',-1,'62000000-0000-4000-8000-000000000008'); raise exception 'closed accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_LOCKED' then raise; end if; end;
 r:=public.set_agenda_attendance(c,'52000000-0000-4000-8000-000000000004',p2,'PRESENT',-1,'62000000-0000-4000-8000-000000000009','admin check');
 if r->>'status'<>'PRESENT' then raise exception 'outfield failed'; end if;
 begin perform public.set_agenda_attendance(c,'52000000-0000-4000-8000-000000000004',p3,'PRESENT',-1,'62000000-0000-4000-8000-000000000010','admin check'); raise exception 'reserved keeper place accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.set_agenda_attendance('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','ABSENT',1,'62000000-0000-4000-8000-000000000007','attempt'); raise exception 'member changed another player'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests)<>5 or (select count(*) from gasbola_private.attendance_history)<>6 then raise exception 'receipt/audit mismatch'; end if;
end $$;
select 'PASS: attendance transaction regression, including closed agenda and reserved GK quota' as result;
rollback;