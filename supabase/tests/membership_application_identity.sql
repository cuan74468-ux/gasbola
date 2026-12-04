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
-- Membership and guest overlap regression.
insert into public.profiles(user_id,display_name) values('12000000-0000-4000-8000-000000000003','Synthetic Applicant') on conflict(user_id) do update set display_name=excluded.display_name;
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin perform public.manage_club_membership('22000000-0000-4000-8000-000000000001',gen_random_uuid(),'JOIN',-1,p_position=>'FW'); raise exception 'default closed bypass'; exception when object_not_in_prerequisite_state then if sqlerrm<>'JOIN_CLOSED_OR_EXISTS' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 perform public.manage_club_membership('22000000-0000-4000-8000-000000000001',gen_random_uuid(),'CONFIGURE',0,p_mode=>'OPEN');
 perform public.manage_club_agenda_guest('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001',gen_random_uuid(),'CONFIGURE',0,p_open=>true,p_cap=>1,p_caption=>'Mabar',p_cost=>'Gratis');
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000001'; g uuid; r jsonb; req uuid:=gen_random_uuid(); mid uuid; pid uuid; begin
 r:=public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',-1,p_position=>'FW'); g:=(r->>'guest_id')::uuid;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'JOIN',-1,p_position=>'FW'); raise exception 'overlap accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'GUEST_ACTIVE' then raise; end if; end;
 perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'WITHDRAW',0,p_guest=>g);
 r:=public.manage_club_membership(c,req,'JOIN',-1,p_position=>'FW',p_jersey=>7); mid:=(r->>'member_id')::uuid; pid:=(r->>'player_id')::uuid;
 if r->>'status' is distinct from 'PENDING' or r->>'revision' is distinct from '0' then raise exception 'join failed'; end if;
 if not exists(select 1 from public.club_players where id=pid and status='PENDING') then raise exception 'own pending invisible'; end if;
 if exists(select 1 from public.club_players where club_id=c and id<>pid) then raise exception 'pending roster leaked'; end if;
 if public.manage_club_membership(c,req,'JOIN',-1,p_position=>'FW',p_jersey=>7) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.manage_club_membership(c,req,'JOIN',-1,p_position=>'MF',p_jersey=>7); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'APPROVE',0,p_member=>mid); raise exception 'self approve accepted'; exception when insufficient_privilege then null; end;
 begin perform public.manage_club_agenda_guest(c,a,gen_random_uuid(),'APPLY',1,p_position=>'FW'); raise exception 'pending member guest accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'GUEST_MEMBER' then raise; end if; end;
 perform public.manage_club_membership(c,gen_random_uuid(),'WITHDRAW',0,p_member=>mid,p_reason=>'Change position');
 r:=public.manage_club_membership(c,gen_random_uuid(),'JOIN',1,p_position=>'MF',p_jersey=>7);
 if r->>'member_id' is distinct from mid::text or r->>'player_id' is distinct from pid::text or r->>'revision' is distinct from '2' then raise exception 'rejoin changed identity'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid; r jsonb; begin
 select member_id into mid from public.list_club_memberships(c) where member_status='PENDING';
 if mid is null then raise exception 'review listing missing'; end if;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'APPROVE',1,p_member=>mid); raise exception 'stale review accepted'; exception when serialization_failure then null; end;
 r:=public.manage_club_membership(c,gen_random_uuid(),'REJECT',2,p_member=>mid,p_reason=>'Review again');
 if r->>'status' is distinct from 'REJECTED' then raise exception 'reject failed'; end if;
 begin perform public.list_club_memberships('22000000-0000-4000-8000-000000000002'); raise exception 'cross-club read accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin perform public.manage_club_membership('22000000-0000-4000-8000-000000000001',gen_random_uuid(),'JOIN',3,p_position=>'FW',p_jersey=>7); end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid; r jsonb; begin
 select member_id into mid from public.list_club_memberships(c) where member_status='PENDING';
 r:=public.manage_club_membership(c,gen_random_uuid(),'APPROVE',4,p_member=>mid);
 if r->>'status' is distinct from 'APPROVED' or r->>'revision' is distinct from '5' then raise exception 'approve failed'; end if;
 if not exists(select 1 from public.club_players where membership_id=mid and status='APPROVED') then raise exception 'player not activated'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid; r jsonb; begin
 select id into mid from public.club_memberships where club_id=c;
 r:=public.manage_club_membership(c,gen_random_uuid(),'IDENTITY',5,p_member=>mid,p_position=>'DF',p_jersey=>8);
 if r->>'position' is distinct from 'DF' or r->>'jersey_number' is distinct from '8' then raise exception 'identity failed'; end if;
 begin perform public.list_club_memberships(c); raise exception 'member reviewer access'; exception when insufficient_privilege then null; end;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'CONFIGURE',1,p_mode=>'CLOSED'); raise exception 'member config accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.manage_club_membership(uuid,uuid,text,bigint,uuid,text,integer,text,text)','EXECUTE') or has_function_privilege('anon','public.list_club_memberships(uuid)','EXECUTE') then raise exception 'anon grant'; end if;
 if (select count(*) from public.club_memberships where club_id='22000000-0000-4000-8000-000000000001')<>3 then raise exception 'duplicate membership'; end if;
end $$;
select 'PASS: membership application, linked player identity, review, guest overlap and access' as result;
rollback;