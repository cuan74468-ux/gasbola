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
-- Governance uses synthetic platform admin and rolls back all data.
insert into gasbola_private.platform_admins(user_id) values('12000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; m uuid:='32000000-0000-4000-8000-000000000002'; id1 uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); r jsonb; begin
 r:=public.manage_club_role_request(c,id1,req,-1,'REQUEST',m,'MATCH_ADMIN',p_reason=>'Manage matches');
 if r->>'status' is distinct from 'PENDING' or (select role from public.club_memberships where id=m)='MATCH_ADMIN' then raise exception 'premature promotion'; end if;
 if public.manage_club_role_request(c,id1,req,-1,'REQUEST',m,'MATCH_ADMIN',p_reason=>'Manage matches') is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.manage_club_role_request(c,gen_random_uuid(),gen_random_uuid(),-1,'REQUEST',m,'TREASURER',p_reason=>'Duplicate'); raise exception 'duplicate accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.manage_club_role_request(c,id1,gen_random_uuid(),0,'REVIEW',p_approve=>true,p_reason=>'Self review'); raise exception 'owner reviews'; exception when insufficient_privilege then null; end;
 if not exists(select 1 from public.list_club_role_requests(c) where id=id1 and status='PENDING') then raise exception 'owner queue missing'; end if;
 perform set_config('test.role_request',id1::text,true);
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.list_club_role_requests('22000000-0000-4000-8000-000000000001'); raise exception 'member queue accessible'; exception when insufficient_privilege then null; end;
 begin perform public.manage_club_role_request('22000000-0000-4000-8000-000000000001',gen_random_uuid(),gen_random_uuid(),-1,'REQUEST','32000000-0000-4000-8000-000000000002','TREASURER',p_reason=>'Self promotion'); raise exception 'member promotion'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; id1 uuid:=current_setting('test.role_request')::uuid; r jsonb; req uuid:=gen_random_uuid(); begin
 if not exists(select 1 from public.list_club_role_requests() where id=id1 and status='PENDING') then raise exception 'admin queue missing'; end if;
 r:=public.manage_club_role_request(c,id1,req,0,'REVIEW',p_approve=>true,p_reason=>'Verified role');
 if r->>'status' is distinct from 'APPROVED' or r->>'member_revision' is distinct from '1' then raise exception 'approval failed'; end if;
 if public.manage_club_role_request(c,id1,req,0,'REVIEW',p_approve=>true,p_reason=>'Verified role') is distinct from r then raise exception 'approval replay'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 if not exists(select 1 from public.club_memberships where id='32000000-0000-4000-8000-000000000002' and role='MATCH_ADMIN') then raise exception 'role not applied'; end if;
 perform public.save_club_agenda('22000000-0000-4000-8000-000000000001',gen_random_uuid(),-1,gen_random_uuid(),'TRAINING',now()+interval '1 day','Arena',10,null,false,0,0);
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; m uuid:='32000000-0000-4000-8000-000000000002'; id2 uuid:=gen_random_uuid(); id3 uuid:=gen_random_uuid(); begin
 perform public.manage_club_role_request(c,id2,gen_random_uuid(),-1,'REQUEST',m,'TREASURER',p_reason=>'Finance work');
 perform public.manage_club_role_request(c,id2,gen_random_uuid(),0,'CANCEL',p_reason=>'Withdraw request');
 perform public.manage_club_role_request(c,id3,gen_random_uuid(),-1,'REQUEST',m,'TREASURER',p_reason=>'Finance work');
 perform public.manage_club_membership(c,gen_random_uuid(),'RETIRE',1,p_member=>m,p_reason=>'Retire member');
 if not exists(select 1 from public.list_club_role_requests(c) where id=id3 and status='CANCELLED' and decision_reason='MEMBERSHIP_INELIGIBLE') then raise exception 'retirement did not cancel role'; end if;
 perform set_config('test.cancelled_request',id3::text,true);
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.manage_club_role_request('22000000-0000-4000-8000-000000000001',current_setting('test.cancelled_request')::uuid,gen_random_uuid(),1,'REVIEW',p_approve=>true,p_reason=>'Late approval'); raise exception 'cancelled approved'; exception when object_not_in_prerequisite_state then null; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.club_memberships where id='32000000-0000-4000-8000-000000000002' and status='INACTIVE' and role='MEMBER') then raise exception 'retirement role not reset'; end if;
 if has_table_privilege('authenticated','gasbola_private.role_requests','SELECT') or has_function_privilege('anon','public.manage_club_role_request(uuid,uuid,uuid,bigint,text,uuid,text,boolean,text)','EXECUTE') then raise exception 'grant leak'; end if;
end $$;
select 'PASS: role request, admin approval, actual role access, cancellation and retirement revocation' as result;
rollback;