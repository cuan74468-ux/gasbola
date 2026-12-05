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
-- Invite credentials never appear in persistent receipts; invite only grants a pending membership.
insert into auth.users(id,aud,role,email) values('12000000-0000-4000-8000-000000000004','authenticated','authenticated','invite-user@example.invalid');
insert into public.profiles(user_id,display_name) values('12000000-0000-4000-8000-000000000004','Invite user');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb; token text; begin
 r:=public.rotate_club_invite(c,req,0);
 token:=r->>'code';
 if token is null or token !~ '^[A-F0-9]{32}$' or r->>'revision' is distinct from '1' then raise exception 'rotation failed'; end if;
 if (public.rotate_club_invite(c,req,0)->>'code') is not null then raise exception 'replay leaked code'; end if;
 perform set_config('test.old_token',token,true);
 r:=public.rotate_club_invite(c,gen_random_uuid(),1);
 if r->>'code'=token then raise exception 'rotation reused code'; end if;
 perform set_config('test.token',r->>'code',true);
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; req uuid:=gen_random_uuid(); r jsonb; begin
 begin perform public.manage_club_membership(c,gen_random_uuid(),'JOIN',-1,p_position=>'FW'); raise exception 'direct invite mode bypass'; exception when object_not_in_prerequisite_state then if sqlerrm<>'JOIN_CLOSED_OR_EXISTS' then raise; end if; end;
 begin perform public.join_club_by_invite(current_setting('test.old_token'),gen_random_uuid(),-1,'FW'); raise exception 'rotated code accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVITE_INVALID' then raise; end if; end;
 begin perform public.join_club_by_invite(current_setting('test.token'),gen_random_uuid(),-1,'FW',null,'22000000-0000-4000-8000-000000000002'); raise exception 'wrong club accepted'; exception when invalid_parameter_value then null; end;
 r:=public.join_club_by_invite(lower(current_setting('test.token')),req,-1,'FW',14);
 if r->>'status' is distinct from 'PENDING' or r->>'role' is distinct from 'MEMBER' then raise exception 'invite join failed'; end if;
 if exists(select 1 from public.clubs where id=c) then raise exception 'pending membership sees club'; end if;
 perform set_config('test.join_request',req::text,true);
 perform set_config('test.member',r->>'member_id',true);
 perform set_config('test.join_result',r::text,true);
 begin perform public.rotate_club_invite(c,gen_random_uuid(),2); raise exception 'member rotates'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; begin
 perform public.manage_club_membership(c,gen_random_uuid(),'CONFIGURE',2,p_mode=>'CLOSED');
 perform public.manage_club_membership(c,gen_random_uuid(),'APPROVE',0,p_member=>current_setting('test.member')::uuid);
 begin perform public.manage_club_membership(c,gen_random_uuid(),'CONFIGURE',3,p_mode=>'INVITE'); raise exception 'invite mode without code'; exception when object_not_in_prerequisite_state then if sqlerrm<>'INVITE_REQUIRED' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ begin
 if public.join_club_by_invite(current_setting('test.token'),current_setting('test.join_request')::uuid,-1,'FW',14) is distinct from current_setting('test.join_result')::jsonb then raise exception 'original join replay failed after close'; end if;
 begin perform public.join_club_by_invite(current_setting('test.token'),gen_random_uuid(),-1,'FW'); raise exception 'closed code accepted'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
 if exists(select 1 from gasbola_private.club_invite_codes where club_id='22000000-0000-4000-8000-000000000001') then raise exception 'code not revoked'; end if;
 if exists(select 1 from gasbola_private.attendance_requests where payload::text like '%'||current_setting('test.token')||'%' or result::text like '%'||current_setting('test.token')||'%') then raise exception 'plaintext code persisted'; end if;
 if has_table_privilege('authenticated','gasbola_private.club_invite_codes','SELECT') or has_function_privilege('authenticated','gasbola_private.manage_membership_core(uuid,uuid,text,bigint,uuid,text,integer,text,text,text)','EXECUTE') or has_function_privilege('anon','public.join_club_by_invite(text,uuid,bigint,text,integer,uuid)','EXECUTE') then raise exception 'grant leak'; end if;
end $$;
select 'PASS: invite rotation, pending admission, approval, revocation, replay and credential privacy' as result;
rollback;