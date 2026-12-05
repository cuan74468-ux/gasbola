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
-- Link existing manual roster identity, including existing RSVP, without duplicating player.
insert into auth.users(id,aud,role,email) values('12000000-0000-4000-8000-000000000004','authenticated','authenticated','link-test@example.invalid');
insert into public.profiles(user_id,display_name) values('12000000-0000-4000-8000-000000000004','Claimant');
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position) values('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000003','PRESENT','FW');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; pl uuid:='42000000-0000-4000-8000-000000000003'; cr uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); r jsonb; begin
 r:=public.manage_club_player_link(c,pl,cr,req,0,'ISSUE','Confirm player identity');
 if r->>'status' is distinct from 'ISSUED' or r->>'code' is null then raise exception 'issue failed'; end if;
 if public.manage_club_player_link(c,pl,cr,req,0,'ISSUE','Confirm player identity')->>'code' is not null then raise exception 'plaintext replay'; end if;
 perform set_config('test.code',r->>'code',true); perform set_config('test.claim',cr::text,true);
 begin perform public.manage_club_player_link(c,pl,gen_random_uuid(),gen_random_uuid(),0,'ISSUE','Duplicate'); raise exception 'duplicate issued'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.claim_club_player(current_setting('test.code'),gen_random_uuid()); raise exception 'owner claim accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.manage_club_player_link(c,pl,cr,gen_random_uuid(),0,'APPROVE','Premature approval'); raise exception 'premature approval accepted'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.claim_club_player(current_setting('test.code'),gen_random_uuid()); raise exception 'existing member claim accepted'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ declare r jsonb; req uuid:=gen_random_uuid(); begin
 r:=public.claim_club_player(lower(current_setting('test.code')),req);
 if r->>'status' is distinct from 'CLAIMED' or r->>'revision' is distinct from '1' then raise exception 'claim failed'; end if;
 if public.claim_club_player(current_setting('test.code'),req) is distinct from r then raise exception 'claim replay failed'; end if;
 if exists(select 1 from public.clubs where id='22000000-0000-4000-8000-000000000001') then raise exception 'premature access'; end if;
 if not exists(select 1 from public.list_player_link_claims() where claim_id=current_setting('test.claim')::uuid and status='CLAIMED') then raise exception 'own claim missing'; end if;
 begin perform public.claim_club_player(current_setting('test.code'),gen_random_uuid()); raise exception 'consumed code reused'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; pl uuid:='42000000-0000-4000-8000-000000000003'; cr uuid:=current_setting('test.claim')::uuid; req uuid:=gen_random_uuid(); r jsonb; begin
 if not exists(select 1 from public.list_player_link_claims(c) where claim_id=cr and claimant_name='Claimant') then raise exception 'review projection missing'; end if;
 r:=public.manage_club_player_link(c,pl,cr,req,1,'APPROVE','Identity confirmed');
 if r->>'status' is distinct from 'APPROVED' or r->>'player_id' is distinct from pl::text or r->>'membership_id' is null then raise exception 'approval failed'; end if;
 if public.manage_club_player_link(c,pl,cr,req,1,'APPROVE','Identity confirmed') is distinct from r then raise exception 'approval replay failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000004',true);
do $$ begin
 if not exists(select 1 from public.club_memberships where club_id='22000000-0000-4000-8000-000000000001' and user_id=auth.uid() and role='MEMBER' and status='APPROVED') or not exists(select 1 from public.agenda_attendance where player_id='42000000-0000-4000-8000-000000000003' and status='PRESENT') then raise exception 'linked access/history missing'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.club_players where club_id='22000000-0000-4000-8000-000000000001')<>3 then raise exception 'duplicate player created'; end if;
 if exists(select 1 from gasbola_private.attendance_requests where payload::text like '%'||current_setting('test.code')||'%' or result::text like '%'||current_setting('test.code')||'%') then raise exception 'plaintext persisted'; end if;
 if has_table_privilege('authenticated','gasbola_private.player_link_claims','SELECT') or has_function_privilege('anon','public.claim_club_player(text,uuid)','EXECUTE') then raise exception 'grant leak'; end if;
end $$;
select 'PASS: manual player linking, two-party consent, stable identity and retained attendance' as result;
rollback;