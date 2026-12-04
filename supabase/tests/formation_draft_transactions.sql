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
-- Tactical drafts for both parent types.
update public.club_agendas set kind='INTERNAL_MATCH',capacity=20,goalkeeper_capacity=null,starts_at=(((now() at time zone 'Asia/Jakarta')::date+1)+time '18:00') at time zone 'Asia/Jakarta' where id='52000000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; a uuid:='52000000-0000-4000-8000-000000000004'; d date:=(now() at time zone 'Asia/Jakarta')::date; req uuid:=gen_random_uuid(); prep jsonb:='{"playersPerTeam":5,"teams":[{"label":"Merah","color":"#ff0000"},{"label":"Biru","color":"#0000ff"}]}'; pts jsonb:='[{"x":50,"y":90},{"x":25,"y":65},{"x":75,"y":65},{"x":25,"y":30},{"x":75,"y":30}]'; r jsonb; fid uuid;
begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'League',d,d+7,20,false);
 perform public.save_club_season_plan(c,s,gen_random_uuid(),0,2,20,1,'FRIENDLY',1,jsonb_build_array(jsonb_build_object('date',d+1,'time','18:00')),'Arena',prep);
 r:=public.manage_club_formation_draft(c,s,null,req,1,1,'SAVE',pts); fid:=(r->>'draft_id')::uuid;
 if r->>'parent_revision' is distinct from '2' or r->>'draft_revision' is distinct from '0' then raise exception 'draft create'; end if;
 if public.manage_club_formation_draft(c,s,null,req,1,1,'SAVE',pts) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.manage_club_formation_draft(c,s,null,req,1,2,'SAVE',pts); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.manage_club_formation_draft(c,s,null,gen_random_uuid(),2,1,'SAVE',jsonb_set(pts,'{0,x}','96')); raise exception 'range accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_POINTS' then raise; end if; end;
 begin perform public.manage_club_formation_draft(c,s,null,gen_random_uuid(),2,1,'SAVE',pts-0); raise exception 'wrong count accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.manage_club_formation_draft(c,s,null,gen_random_uuid(),2,3,'SAVE',pts); raise exception 'wrong slot accepted'; exception when object_not_in_prerequisite_state then null; end;
 r:=public.manage_club_formation_draft(c,s,null,gen_random_uuid(),2,1,'SAVE',jsonb_set(pts,'{0,y}','85'));
 if r->>'draft_id' is distinct from fid::text or r->>'draft_revision' is distinct from '1' or r->>'parent_revision' is distinct from '3' then raise exception 'edit failed'; end if;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),3,null,null,null,null,null,null,null); raise exception 'plan cleared despite draft'; exception when object_not_in_prerequisite_state then if sqlerrm<>'DRAFT_RECONCILIATION_REQUIRED' then raise; end if; end;
 r:=public.manage_club_formation_draft(c,s,null,gen_random_uuid(),3,1,'CLEAR',null,'Change squad size');
 if r->>'cleared' is distinct from 'true' or r#>>'{previous,points,0,y}' is distinct from '85' then raise exception 'clear audit failed'; end if;
 begin perform public.manage_club_formation_draft(c,s,null,gen_random_uuid(),3,1,'SAVE',pts); raise exception 'stale accepted'; exception when serialization_failure then null; end;
 perform public.save_club_season_plan(c,s,gen_random_uuid(),4,null,null,null,null,null,null,null);
 perform public.save_club_agenda_plan(c,a,0,gen_random_uuid(),2,5,1,'FRIENDLY',1,prep);
 r:=public.manage_club_formation_draft(c,null,a,gen_random_uuid(),1,2,'SAVE',pts);
 if r->>'parent_revision' is distinct from '2' then raise exception 'agenda save failed'; end if;
 begin perform public.manage_club_formation_draft(c,s,a,gen_random_uuid(),2,1,'SAVE',pts); raise exception 'two parents accepted'; exception when invalid_parameter_value then null; end;
 perform public.set_agenda_state(c,a,'CLOSE',2,gen_random_uuid());
 begin perform public.manage_club_formation_draft(c,null,a,gen_random_uuid(),3,2,'CLEAR',null,'Locked'); raise exception 'closed edit accepted'; exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.manage_club_formation_draft('22000000-0000-4000-8000-000000000001',null,'52000000-0000-4000-8000-000000000004',gen_random_uuid(),3,2,'CLEAR',null,'Unauthorized'); raise exception 'member edit accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from public.formation_drafts where club_id='22000000-0000-4000-8000-000000000001') then raise exception 'cross-club draft read'; end if;
 begin perform public.manage_club_formation_draft('22000000-0000-4000-8000-000000000001',null,'52000000-0000-4000-8000-000000000004',gen_random_uuid(),3,2,'CLEAR',null,'Cross club'); raise exception 'cross-club edit accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.formation_drafts)<>1 then raise exception 'draft count'; end if;
 if not exists(select 1 from gasbola_private.attendance_requests where payload->>'action'='FORMATION_CLEAR' and result#>>'{previous,points,0,y}'='85') then raise exception 'private cleared draft audit missing'; end if;
 if has_function_privilege('anon','public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text)','EXECUTE') then raise exception 'anon grant'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select public.set_agenda_state('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','REOPEN',3,gen_random_uuid());
reset role;
insert into public.club_competitions(club_id,agenda_id,name,format,duration_minutes,legs) values('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000004','Synthetic competition','FRIENDLY',5,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.manage_club_formation_draft('22000000-0000-4000-8000-000000000001',null,'52000000-0000-4000-8000-000000000004',gen_random_uuid(),4,2,'CLEAR',null,'Competition locked'); raise exception 'competition clear accepted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
reset role;
select 'PASS: tactical draft save/edit/clear, revision, reconciliation, tenant and competition protection' as result;
rollback;