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
-- Synthetic onboarding only: no actual admin or account is provisioned.
insert into auth.users(id,aud,role,email) values
('12000000-0000-4000-8000-000000000004','authenticated','authenticated','onboarding-new@example.invalid'),
('12000000-0000-4000-8000-000000000005','authenticated','authenticated','onboarding-reject@example.invalid');
insert into gasbola_private.platform_admins(user_id) values('12000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000004'; q uuid:=gen_random_uuid(); r jsonb; req uuid:=gen_random_uuid(); begin
 begin perform public.request_my_club(c,gen_random_uuid(),'New club','FUTSAL','City','Arena',5); raise exception 'missing profile accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'PROFILE_REQUIRED' then raise; end if; end;
 r:=public.save_my_profile(q,-1,' New Owner ','City','GK',9,' NEW_OWNER ');
 if r#>>'{profile,username}' is distinct from 'new_owner' or r#>>'{profile,revision}' is distinct from '0' then raise exception 'profile creation failed'; end if;
 if public.save_my_profile(q,-1,' New Owner ','City','GK',9,' NEW_OWNER ') is distinct from r then raise exception 'profile replay failed'; end if;
 begin perform public.save_my_profile(gen_random_uuid(),-1,'Another','City','FW'); raise exception 'stale profile accepted'; exception when serialization_failure then null; end;
 begin perform public.request_my_club(c,gen_random_uuid(),'New club','FUTSAL','City','Arena',7); raise exception 'wrong sport format accepted'; exception when invalid_parameter_value then null; end;
 r:=public.request_my_club(c,req,'New club','FUTSAL','City','Arena',5);
 if r->>'status' is distinct from 'PENDING' or not exists(select 1 from public.clubs where id=c and status='PENDING') or not exists(select 1 from public.club_players where club_id=c and status='PENDING' and jersey_number=9 and position='GK') then raise exception 'onboarding failed'; end if;
 if public.request_my_club(c,req,'New club','FUTSAL','City','Arena',5) is distinct from r then raise exception 'club replay failed'; end if;
 begin perform public.request_my_club(gen_random_uuid(),gen_random_uuid(),'Duplicate','FUTSAL','City','Arena',5); raise exception 'duplicate ownership accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'REQUEST_EXISTS' then raise; end if; end;
 begin perform public.review_club_request(c,gen_random_uuid(),0,true,'Self approve'); raise exception 'self approval accepted'; exception when insufficient_privilege then null; end;
 perform public.save_my_profile(gen_random_uuid(),0,'Renamed owner','City','FW',10,'new_owner');
 if not exists(select 1 from public.club_players where club_id=c and display_name='Renamed owner' and position='GK' and jersey_number=9 and revision=1) then raise exception 'linked identity changed club-specific attributes'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000005',true);
do $$ begin
 begin perform public.save_my_profile(gen_random_uuid(),-1,'Other owner','City','FW',null,'NEW_OWNER'); raise exception 'duplicate username accepted'; exception when invalid_parameter_value then if sqlerrm<>'USERNAME_TAKEN' then raise; end if; end;
 perform public.save_my_profile(gen_random_uuid(),-1,'Other owner','City','FW');
 perform public.request_my_club('22000000-0000-4000-8000-000000000005',gen_random_uuid(),'Other club','MINI_SOCCER','City','Arena',7);
 if exists(select 1 from public.clubs where id='22000000-0000-4000-8000-000000000004') or exists(select 1 from public.profiles where user_id='12000000-0000-4000-8000-000000000004') then raise exception 'cross-user data exposed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000004'; req uuid:=gen_random_uuid(); r jsonb; begin
 r:=public.review_club_request(c,req,0,true,'Verified club');
 if r->>'status' is distinct from 'APPROVED' or r->>'revision' is distinct from '1' then raise exception 'approval failed'; end if;
 if public.review_club_request(c,req,0,true,'Verified club') is distinct from r then raise exception 'review replay failed'; end if;
 perform public.review_club_request('22000000-0000-4000-8000-000000000005',gen_random_uuid(),0,false,'Rejected request');
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000004'; begin
 if not exists(select 1 from public.clubs where id=c and status='APPROVED') or not exists(select 1 from public.club_memberships where club_id=c and role='OWNER' and status='APPROVED') or not exists(select 1 from public.club_players where club_id=c and status='APPROVED') then raise exception 'approval synchronization failed'; end if;
 perform public.save_club_agenda(c,gen_random_uuid(),-1,gen_random_uuid(),'TRAINING',now()+interval '1 day','Arena',10,null,false,0,0);
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000005',true);
do $$ begin
 if not exists(select 1 from public.club_memberships where club_id='22000000-0000-4000-8000-000000000005' and status='REJECTED') then raise exception 'rejection not visible'; end if;
 perform public.request_my_club('22000000-0000-4000-8000-000000000006',gen_random_uuid(),'Reapply club','FOOTBALL','City','Arena',11);
end $$;
reset role;
do $$ begin
 if has_table_privilege('authenticated','gasbola_private.platform_admins','INSERT') or has_table_privilege('authenticated','gasbola_private.identity_requests','SELECT') or has_function_privilege('anon','public.save_my_profile(uuid,bigint,text,text,text,integer,text)','EXECUTE') then raise exception 'grant leak'; end if;
end $$;
select 'PASS: profile creation, identity updates, club request/review, authorization and owner agenda integration' as result;
rollback;