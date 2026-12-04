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
-- Guest lifecycle with shared capacity and waitlist.
insert into public.profiles(user_id,display_name) values('12000000-0000-4000-8000-000000000003','Synthetic Guest') on conflict(user_id) do update set display_name=excluded.display_name;
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','PRESENT','GK',null);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',gen_random_uuid(),'CONFIGURE',0,p_open=>true,p_cap=>1,p_caption=>'Open Mabar',p_cost=>'Rp15.000');
 if r->>'guest_open' is distinct from 'true' or r->>'agenda_revision' is distinct from '1' then raise exception 'configure failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',gen_random_uuid(),'APPLY',-1,p_position=>'FW'); raise exception 'member overlap accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'GUEST_MEMBER' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb; g uuid; begin
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',-1,p_position=>'GK'); raise exception 'full GK accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise; end if; end;
 r:=public.manage_club_agenda_guest(c,a,req,'APPLY',-1,p_position=>'FW'); g:=(r->>'guest_id')::uuid;
 if r->>'guest_status' is distinct from 'PENDING' or r->>'guest_revision' is distinct from '0' then raise exception 'apply failed'; end if;
 if public.manage_club_agenda_guest(c,a,req,'APPLY',-1,p_position=>'FW') is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.manage_club_agenda_guest(c,a,req,'APPLY',-1,p_position=>'MF'); raise exception 'request conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',0,p_guest=>g); raise exception 'self approval accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; g uuid; r jsonb; begin
 select id into g from public.agenda_guests where agenda_id=a;
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'REJECT',0,p_guest=>g);
 if r->>'guest_status' is distinct from 'REJECTED' then raise exception 'reject failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare r jsonb; begin
 r:=public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',gen_random_uuid(),'APPLY',1,p_position=>'FW');
 if r->>'guest_revision' is distinct from '2' then raise exception 'reapply failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; g uuid; r jsonb; begin
 select id into g from public.agenda_guests where agenda_id=a;
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',1,p_guest=>g); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',2,p_guest=>g);
 if r->>'guest_status' is distinct from 'APPROVED' then raise exception 'approve failed'; end if;
end $$;
reset role;
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','WAITING','FW',1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; g uuid; r jsonb; begin
 select id into g from public.agenda_guests where agenda_id=a;
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'WITHDRAW',3,p_guest=>g);
 if r->>'guest_status' is distinct from 'WITHDRAWN' then raise exception 'withdraw failed'; end if;
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',4,p_position=>'FW'); raise exception 'full agenda accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.agenda_attendance where agenda_id='52000000-0000-4000-8000-000000000001' and player_id='42000000-0000-4000-8000-000000000003' and status='PRESENT') then raise exception 'queue failed'; end if;
 if (select count(*) from gasbola_private.attendance_requests)<>6 then raise exception 'receipt mismatch'; end if;
 if has_function_privilege('anon','public.manage_club_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Second agenda exercises closure, approved removal, and ownership isolation.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 perform public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004',gen_random_uuid(),'CONFIGURE',0,p_open=>true,p_cap=>2,p_caption=>'Second offer',p_cost=>'Gratis');
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 perform public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004',gen_random_uuid(),'APPLY',-1,p_position=>'FW');
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; g uuid; r jsonb; begin
 select id into g from public.agenda_guests where agenda_id=a;
 perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'CONFIGURE',2,p_open=>false);
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',0,p_guest=>g); raise exception 'closed offer approved'; exception when object_not_in_prerequisite_state then if sqlerrm<>'INVALID_STATE' then raise; end if; end;
 perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'CONFIGURE',3,p_open=>true,p_cap=>2,p_caption=>'Reopened',p_cost=>'Gratis');
 perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPROVE',0,p_guest=>g);
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'WITHDRAW',1,p_guest=>g); raise exception 'other guest withdrawn'; exception when insufficient_privilege then null; end;
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'REMOVE',1,p_guest=>g);
 if r->>'guest_status' is distinct from 'CANCELLED' then raise exception 'remove failed'; end if;
 begin perform public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002',gen_random_uuid(),'CONFIGURE',0,p_open=>true,p_cap=>1,p_caption=>'',p_cost=>'Gratis'); raise exception 'cross-club configure accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests)<>12 then raise exception 'second receipt mismatch'; end if;
end $$;
do $$ begin
 if (select count(*) from gasbola_private.guest_status_history)<>8 then raise exception 'guest audit count mismatch'; end if;
 if (select count(*) from gasbola_private.guest_status_history where previous_status is null and action='APPLY' and new_status='PENDING')<>2 then raise exception 'initial application audit missing'; end if;
 if (select count(*) from gasbola_private.guest_status_history where action='REMOVE' and previous_status='APPROVED' and new_status='CANCELLED')<>1 then raise exception 'remove audit missing'; end if;
end $$;
select 'PASS: Open Mabar full guest lifecycle including private audit history' as result;
rollback;