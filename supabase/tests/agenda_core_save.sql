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
-- Synthetic core agenda save regression; isolated migration target only.
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','PRESENT','GK',null),
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','WAITING','FW',1);
insert into public.agenda_guests(club_id,agenda_id,user_id,display_name,position,status) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003','Synthetic Guest','FW','APPROVED');
update public.club_agendas set guest_capacity=1 where id='52000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; n uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); dt timestamptz:=now()+interval '2 days'; r jsonb;
begin
 r:=public.save_club_agenda(c,n,-1,req,'EXTERNAL_MATCH',dt,'New venue',12,2,true,15000,10000,'Opposing club',7);
 if r->>'revision' is distinct from '0' or r->>'agenda_id' is distinct from n::text then raise exception 'create failed'; end if;
 if public.save_club_agenda(c,n,-1,req,'EXTERNAL_MATCH',dt,'New venue',12,2,true,15000,10000,'Opposing club',7) is distinct from r then raise exception 'create replay failed'; end if;
 begin perform public.save_club_agenda(c,n,-1,req,'EXTERNAL_MATCH',dt,'Other venue',12,2,true,15000,10000,'Opposing club',7); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 if not exists(select 1 from public.club_agendas where id=n and player_fee_idr=15000 and goalkeeper_fee_idr=10000 and external_players_per_team=7 and opponent_name='Opposing club') then raise exception 'fields missing'; end if;
 begin perform public.save_club_agenda(c,a,0,gen_random_uuid(),'TRAINING',dt,'Venue',2,2,true,0,0); raise exception 'GK quota accepted despite guest'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise; end if; end;
 begin perform public.save_club_agenda(c,a,0,gen_random_uuid(),'TRAINING',dt,'Venue',3,1,false,0,0); raise exception 'disabled populated queue'; exception when object_not_in_prerequisite_state then if sqlerrm<>'WAITLIST_NOT_EMPTY' then raise; end if; end;
 r:=public.save_club_agenda(c,a,0,gen_random_uuid(),'TRAINING',dt,'Expanded venue',3,1,true,5000,0);
 if r->>'revision' is distinct from '1' or r->>'capacity' is distinct from '3' then raise exception 'edit failed'; end if;
 if not exists(select 1 from public.club_agendas where id=a and venue='Expanded venue' and player_fee_idr=5000) then raise exception 'edit fields failed'; end if;
 if not exists(select 1 from public.agenda_attendance where agenda_id=a and player_id='42000000-0000-4000-8000-000000000003' and status='PRESENT' and revision=1 and wait_order is null) then raise exception 'queue promotion failed'; end if;
 begin perform public.save_club_agenda(c,a,1,gen_random_uuid(),'TRAINING',dt,'Venue',2,1,true,0,0); raise exception 'combined capacity shrink accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_FULL' then raise; end if; end;
 begin perform public.save_club_agenda(c,a,0,gen_random_uuid(),'TRAINING',dt,'Venue',3,1,true,0,0); raise exception 'stale accepted'; exception when serialization_failure then if sqlerrm<>'STALE' then raise; end if; end;
 begin perform public.save_club_agenda(c,n,0,gen_random_uuid(),'TRAINING',dt,'Venue',3,1,true,0,0); raise exception 'kind change accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.save_club_agenda(c,gen_random_uuid(),-1,gen_random_uuid(),'EXTERNAL_MATCH',dt,'Venue',3,1,true,0,0,null,7); raise exception 'missing opponent accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.save_club_agenda(c,gen_random_uuid(),-1,gen_random_uuid(),'TRAINING',dt,'Venue',3,1,true,-1,0); raise exception 'negative fee accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.save_club_agenda(c,'52000000-0000-4000-8000-000000000003',0,gen_random_uuid(),'INTERNAL_MATCH',dt,'Venue',3,1,true,0,0); raise exception 'closed edit accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.save_club_agenda('22000000-0000-4000-8000-000000000002',gen_random_uuid(),-1,gen_random_uuid(),'TRAINING',dt,'Venue',3,1,true,0,0); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.save_club_agenda('22000000-0000-4000-8000-000000000001',gen_random_uuid(),-1,gen_random_uuid(),'TRAINING',now()+interval '1 day','Venue',3,1,true,0,0); raise exception 'member create accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests)<>2 or (select count(*) from gasbola_private.attendance_history)<>1 then raise exception 'receipt/history mismatch'; end if;
 if has_function_privilege('anon','public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
select 'PASS: agenda core create/edit regression' as result;
rollback;