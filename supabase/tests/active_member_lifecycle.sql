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
-- Registered member retirement: revoke club authority, preserve identity, reconcile participation.
update public.club_memberships set role='MATCH_ADMIN' where id='32000000-0000-4000-8000-000000000002';
update public.club_players set player_number=12,jersey_number=7 where id='42000000-0000-4000-8000-000000000002';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','PRESENT','FW',null),
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','WAITING','FW',1),
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000003','42000000-0000-4000-8000-000000000002','PRESENT','FW',null);
insert into public.club_seasons(id,club_id,name,starts_on,ends_on,capacity) values
('82000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','Synthetic season',current_date,current_date+7,20);
insert into public.season_entries(club_id,season_id,player_id,position,entry_order) values
('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','FW',1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid:='32000000-0000-4000-8000-000000000002'; begin
 begin perform public.manage_club_membership(c,gen_random_uuid(),'RETIRE',0,p_member=>mid,p_reason=>'Retire'); raise exception 'closed RSVP retirement accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'RSVP_LOCKED' then raise; end if; end;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'RETIRE',0,p_member=>'32000000-0000-4000-8000-000000000001',p_reason=>'Owner protection'); raise exception 'owner retirement accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.club_agendas set starts_at=now()-interval '2 days' where id='52000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid:='32000000-0000-4000-8000-000000000002'; pid uuid:='42000000-0000-4000-8000-000000000002'; req uuid:=gen_random_uuid(); r jsonb; begin
 r:=public.manage_club_membership(c,req,'RETIRE',0,p_member=>mid,p_reason=>'Inactive member');
 if r->>'status' is distinct from 'INACTIVE' or r->>'role' is distinct from 'MEMBER' or r->>'previous_role' is distinct from 'MATCH_ADMIN' or r->>'affected_agendas' is distinct from '1' or r->>'player_id' is distinct from pid::text then raise exception 'retirement failed'; end if;
 if public.manage_club_membership(c,req,'RETIRE',0,p_member=>mid,p_reason=>'Inactive member') is distinct from r then raise exception 'replay failed'; end if;
 if not exists(select 1 from public.agenda_attendance where player_id=pid and agenda_id='52000000-0000-4000-8000-000000000003' and status='PRESENT') then raise exception 'past attendance lost'; end if;
 if not exists(select 1 from public.agenda_attendance where player_id='42000000-0000-4000-8000-000000000003' and status='PRESENT') then raise exception 'queue not promoted'; end if;
 if not exists(select 1 from public.season_entries where player_id=pid and status='WITHDRAWN') then raise exception 'season not withdrawn'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid:='32000000-0000-4000-8000-000000000002'; begin
 begin perform public.list_club_memberships(c); raise exception 'retired reviewer access'; exception when insufficient_privilege then null; end;
 begin perform public.manage_club_membership(c,gen_random_uuid(),'REACTIVATE',1,p_member=>mid,p_reason=>'Self reactivate'); raise exception 'self reactivate accepted'; exception when insufficient_privilege then null; end;
 begin perform public.set_agenda_attendance(c,'52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002','PRESENT',1,gen_random_uuid()); raise exception 'retired RSVP accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.agenda_guests(club_id,agenda_id,user_id,display_name,position,status) values('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','12000000-0000-4000-8000-000000000002','Synthetic former member','FW','APPROVED');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.manage_club_membership('22000000-0000-4000-8000-000000000001',gen_random_uuid(),'REACTIVATE',1,p_member=>'32000000-0000-4000-8000-000000000002',p_reason=>'Returned'); raise exception 'guest overlap accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'GUEST_ACTIVE' then raise; end if; end;
end $$;
reset role;
update public.agenda_guests set status='WITHDRAWN' where user_id='12000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; mid uuid:='32000000-0000-4000-8000-000000000002'; r jsonb; begin
 perform public.manage_club_manual_roster(c,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'IDENTITY',0,p_position=>'FW',p_jersey=>7);
 begin perform public.manage_club_membership(c,gen_random_uuid(),'REACTIVATE',1,p_member=>mid,p_reason=>'Returned'); raise exception 'jersey conflict accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'JERSEY_TAKEN' then raise; end if; end;
 perform public.manage_club_manual_roster(c,'42000000-0000-4000-8000-000000000003',gen_random_uuid(),'IDENTITY',1,p_position=>'FW',p_jersey=>8);
 r:=public.manage_club_membership(c,gen_random_uuid(),'REACTIVATE',1,p_member=>mid,p_reason=>'Returned');
 if r->>'status' is distinct from 'APPROVED' or r->>'role' is distinct from 'MEMBER' or r->>'player_number' is distinct from '12' or r->>'revision' is distinct from '2' then raise exception 'reactivation failed'; end if;
 if not exists(select 1 from public.agenda_attendance where player_id='42000000-0000-4000-8000-000000000002' and agenda_id='52000000-0000-4000-8000-000000000001' and status='ABSENT') then raise exception 'old RSVP resurrected'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('authenticated','gasbola_private.retire_player_participation(uuid,uuid,uuid,uuid)','EXECUTE') or has_function_privilege('anon','gasbola_private.retire_player_participation(uuid,uuid,uuid,uuid)','EXECUTE') then raise exception 'privileged helper exposed'; end if;
 if (select count(*) from gasbola_private.attendance_history where reason='ROSTER_RETIRED')<>1 then raise exception 'retirement audit duplicated or missing'; end if;
end $$;
select 'PASS: active member retirement/reactivation, role revocation, historical participation and overlap guards' as result;
rollback;