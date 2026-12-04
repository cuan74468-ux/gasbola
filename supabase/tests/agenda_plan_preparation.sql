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
-- Internal plan regression; all synthetic writes rolled back.
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status) values
('52000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000001','INTERNAL_MATCH',((now() at time zone 'Asia/Jakarta')::date+1+time '18:00') at time zone 'Asia/Jakarta','Synthetic venue',24,'OPEN');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$
declare c uuid:='22000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000005'; req uuid:=gen_random_uuid(); r jsonb; prep jsonb:='{"playersPerTeam":7,"teams":[{"label":" Merah ","color":"#FF0000"},{"label":"Biru","color":"#0000FF"},{"label":"Putih","color":"#FFFFFF"}]}'; late timestamptz:=((now() at time zone 'Asia/Jakarta')::date+1+time '23:45') at time zone 'Asia/Jakarta';
begin
 r:=public.save_club_agenda_plan(c,a,0,req,3,20,3,'TROFEO',1,prep);
 if r->>'revision' is distinct from '1' or r->>'count' is distinct from '3' or r#>>'{preparation,teams,0,label}' is distinct from 'Merah' or r#>>'{preparation,teams,0,color}' is distinct from '#ff0000' then raise exception 'save/normalize failed'; end if;
 if public.save_club_agenda_plan(c,a,0,req,3,20,3,'TROFEO',1,prep) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.save_club_agenda_plan(c,a,0,req,3,25,3,'TROFEO',1,prep); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),3,20,3,'TROFEO',1,prep); raise exception 'stale accepted'; exception when serialization_failure then if sqlerrm<>'STALE' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,a,1,gen_random_uuid(),3,20,4,'TROFEO',1,prep); raise exception 'wrong count accepted'; exception when invalid_parameter_value then if sqlerrm<>'FORMAT_INVALID' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,a,1,gen_random_uuid(),3,180,3,'TROFEO',1,prep); raise exception 'midnight accepted'; exception when invalid_parameter_value then if sqlerrm<>'PLAN_CROSSES_MIDNIGHT' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,a,1,gen_random_uuid(),3,20,3,'TROFEO',1,jsonb_set(prep,'{teams,1,label}','"merah"')); raise exception 'duplicate label accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PREPARATION' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,a,1,gen_random_uuid(),3,20,3,'TROFEO',1,jsonb_set(prep,'{teams,1,color}','"red"')); raise exception 'invalid color accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PREPARATION' then raise; end if; end;
 begin perform public.save_club_agenda(c,a,1,gen_random_uuid(),'INTERNAL_MATCH',late,'Venue',24,null,true,0,0); raise exception 'core reschedule bypassed plan'; exception when invalid_parameter_value then if sqlerrm<>'PLAN_CROSSES_MIDNIGHT' then raise; end if; end;
 begin perform public.save_club_agenda(c,a,1,gen_random_uuid(),'INTERNAL_MATCH',((now() at time zone 'Asia/Jakarta')::date+1+time '18:00') at time zone 'Asia/Jakarta','Venue',2,null,true,0,0); raise exception 'core capacity bypassed plan'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAN' then raise; end if; end;
 begin perform public.save_club_agenda_plan(c,'52000000-0000-4000-8000-000000000003',0,gen_random_uuid(),2,20,1,'FRIENDLY',1); raise exception 'closed plan accepted'; exception when object_not_in_prerequisite_state then null; end;
 begin perform public.save_club_agenda_plan('22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000002',0,gen_random_uuid(),2,20,1,'FRIENDLY',1); raise exception 'cross-club accepted'; exception when insufficient_privilege then null; end;
 r:=public.save_club_agenda_plan(c,a,1,gen_random_uuid(),4,15,6,'FOURFEO',1);
 if r->>'revision' is distinct from '2' or r->>'count' is distinct from '6' then raise exception 'edit format failed'; end if;
 r:=public.save_club_agenda_plan(c,a,2,gen_random_uuid(),null,null,null,null,null);
 if r->>'revision' is distinct from '3' or r->>'teams' is not null then raise exception 'clear failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.save_club_agenda_plan('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005',3,gen_random_uuid(),2,20,1,'FRIENDLY',1); raise exception 'member plan accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from gasbola_private.attendance_requests)<>3 then raise exception 'receipt mismatch'; end if;
 if has_function_privilege('anon','public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
-- Additional draft and competition lock regression.
insert into public.formation_drafts(club_id,agenda_id,team_slot,points) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005',3,'[{"x":10,"y":10}]');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.save_club_agenda_plan('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005',3,gen_random_uuid(),2,20,1,'FRIENDLY',1); raise exception 'draft deletion bypass'; exception when object_not_in_prerequisite_state then if sqlerrm<>'DRAFT_RECONCILIATION_REQUIRED' then raise; end if; end;
end $$;
reset role;
insert into public.club_competitions(club_id,agenda_id,name,format,duration_minutes,legs) values
('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005','Synthetic competition','FRIENDLY',20,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.save_club_agenda_plan('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000005',3,gen_random_uuid(),3,20,3,'TROFEO',1); raise exception 'competition lock bypass'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.formation_drafts)<>1 or (select count(*) from gasbola_private.attendance_requests)<>3 then raise exception 'draft or receipts changed'; end if;
end $$;
select 'PASS: internal agenda plan and preparation regression including draft and competition locks' as result;
rollback;