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
-- Synthetic competition generation; all writes roll back.
insert into auth.users(id,aud,role,email) values ('12000000-0000-4000-8000-000000000004','authenticated','authenticated','gasbola-competition-guest@example.invalid');
update public.club_agendas set kind='INTERNAL_MATCH',capacity=12,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+3)+time '18:00') at time zone 'Asia/Jakarta',guest_capacity=2,guest_open=true where id='52000000-0000-4000-8000-000000000004';
update public.club_agendas set kind='INTERNAL_MATCH',capacity=12,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:10') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000001';
insert into public.club_players(id,club_id,display_name,position)
select ('43000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'22000000-0000-4000-8000-000000000001','Synthetic '||i,case when i=1 then 'GK' else 'FW' end from generate_series(1,6) i;
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000004',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001';
insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position)
select club_id,'52000000-0000-4000-8000-000000000001',id,'PRESENT',position from public.club_players where club_id='22000000-0000-4000-8000-000000000001' and id in ('42000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000002');
insert into public.agenda_guests(id,club_id,agenda_id,user_id,display_name,position,status) values
('62000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','12000000-0000-4000-8000-000000000003','Guest approved','FW','APPROVED'),
('62000000-0000-4000-8000-000000000002','22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','12000000-0000-4000-8000-000000000004','Guest pending','FW','PENDING');


insert into auth.sessions(id,user_id,not_after) values
('93000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('93000000-0000-4000-8000-000000000002','12000000-0000-4000-8000-000000000002',now()+interval '1 hour'),
('93000000-0000-4000-8000-000000000003','12000000-0000-4000-8000-000000000003',now()+interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000001","session_id":"93000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; z uuid:='83000000-0000-4000-8000-000000000002'; args jsonb; reply jsonb; jpg text:=replace(encode(decode('ffd8'||repeat('ab',20)||'ffd9','hex'),'base64'),chr(10),''); t uuid;
begin
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_expected_revision',0,'p_request',gen_random_uuid(),'p_teams',3,'p_duration',15,'p_count',3,'p_format','TROFEO','p_legs',1);
 perform public.matchday_recovery_reserve('save_club_agenda_plan',args);
 if public.matchday_recovery_execute('save_club_agenda_plan',args)->>'status'<>'COMMITTED' then raise exception 'LOGO_PLAN';end if;
 if public.save_squad_logo('D',a,'T1',0,jpg)->>'revision'<>'1' OR public.get_squad_logo('D',a,'T1')->>'jpeg' IS DISTINCT FROM jpg then raise exception 'LOGO_SAVE';end if;
 begin perform public.save_squad_logo('D',a,'T1',0,null);raise exception 'STALE_ACCEPTED';exception when serialization_failure then null;end;
 begin perform public.save_squad_logo('D',a,'T2',0,'invalid');raise exception 'INVALID_JPEG_ACCEPTED';exception when invalid_parameter_value then null;end;
 begin perform public.get_squad_logo('D',a,'T8');raise exception 'INVALID_SLOT_ACCEPTED';exception when insufficient_privilege then null;end;
 args:=jsonb_build_object('p_club',c,'p_agenda',a,'p_season',null,'p_competition',z,'p_request',gen_random_uuid(),'p_revision',1);
 perform public.matchday_recovery_reserve('generate_club_competition',args);
 reply:=public.matchday_recovery_execute('generate_club_competition',args);
 if reply->>'status'<>'COMMITTED' then raise exception 'LOGO_GENERATE %',reply;end if;
 select id into t from public.competition_teams where competition_id=z and team_slot=1;
 if public.get_squad_logo('C',z,t::text)->>'jpeg' IS DISTINCT FROM jpg then raise exception 'LOGO_DRAW_TRANSFER';end if;
 if public.save_squad_logo('C',z,t::text,1,null)->>'revision'<>'2' OR public.get_squad_logo('D',a,'T1')->>'jpeg' IS NOT NULL then raise exception 'LOGO_REMOVE';end if;
 begin perform public.save_squad_logo('D',a,'T1',2,jpg);raise exception 'DRAFT_AFTER_DRAW_ACCEPTED';exception when object_not_in_prerequisite_state then null;end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000002","session_id":"93000000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ begin
 if public.get_squad_logo('D','52000000-0000-4000-8000-000000000004','T1')->>'revision'<>'2' then raise exception 'MEMBER_READ';end if;
 begin perform public.save_squad_logo('D','52000000-0000-4000-8000-000000000004','T1',2,null);raise exception 'MEMBER_WRITE_ACCEPTED';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"12000000-0000-4000-8000-000000000003","session_id":"93000000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin
 begin perform public.get_squad_logo('D','52000000-0000-4000-8000-000000000004','T1');raise exception 'CROSS_CLUB_READ';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if has_table_privilege('authenticated','gasbola_private.squad_logo_slots','SELECT') OR has_function_privilege('anon','public.get_squad_logo(text,uuid,text)','EXECUTE') then raise exception 'LOGO_PRIVILEGE';end if;
end $$;
select 'CANONICAL_SQUAD_LOGO_PASS';
rollback;
