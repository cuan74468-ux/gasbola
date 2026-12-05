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
-- Multi-day league planning and squad preparation.
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; d date:=(now() at time zone 'Asia/Jakarta')::date; req uuid:=gen_random_uuid(); days jsonb; prep jsonb:='{"playersPerTeam":5,"teams":[{"label":" Merah ","color":"#FF0000"},{"label":"Biru","color":"#0000FF"},{"label":"Putih","color":"#FFFFFF"}]}'; r jsonb;
begin
 perform public.save_club_season(c,s,gen_random_uuid(),-1,'League',d,d+7,20,false);
 days:=jsonb_build_array(jsonb_build_object('date',d+2,'time','19:00'),jsonb_build_object('date',d+1,'time','18:00'));
 r:=public.save_club_season_plan(c,s,req,0,3,20,6,'LEAGUE_TABLE',2,days,'Arena',prep);
 if r->>'revision' is distinct from '1' or r#>>'{days,0,date}' is distinct from (d+1)::text or r#>>'{preparation,teams,0,label}' is distinct from 'Merah' or r#>>'{preparation,teams,0,color}' is distinct from '#ff0000' then raise exception 'plan save failed'; end if;
 if public.save_club_season_plan(c,s,req,0,3,20,6,'LEAGUE_TABLE',2,days,'Arena',prep) is distinct from r then raise exception 'replay failed'; end if;
 begin perform public.save_club_season_plan(c,s,req,0,3,25,6,'LEAGUE_TABLE',2,days,'Arena',prep); raise exception 'conflict accepted'; exception when invalid_parameter_value then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if; end;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,5,'LEAGUE_TABLE',2,days,'Arena',prep); raise exception 'bad count'; exception when invalid_parameter_value then if sqlerrm<>'FORMAT_INVALID' then raise; end if; end;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,6,'LEAGUE_TABLE',2,jsonb_build_array(jsonb_build_object('date',d+1,'time','23:30'),jsonb_build_object('date',d+2,'time','18:00')),'Arena',prep); raise exception 'midnight accepted'; exception when invalid_parameter_value then if sqlerrm<>'PLAN_CROSSES_MIDNIGHT' then raise; end if; end;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,6,'LEAGUE_TABLE',2,jsonb_build_array(days->0,days->0),'Arena',prep); raise exception 'duplicate date accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAN_DAY' then raise; end if; end;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,6,'LEAGUE_TABLE',2,jsonb_build_array(jsonb_build_object('date',d+8,'time','18:00')),'Arena',prep); raise exception 'out of season accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAN_DAY' then raise; end if; end;
 begin perform public.save_club_season(c,s,gen_random_uuid(),1,'Shortened',d,d+1,20,false,p_reason=>'Shorten'); raise exception 'core edit broke plan'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PLAN_DAY' then raise; end if; end;
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,6,'LEAGUE_TABLE',2,days,'Arena',jsonb_set(prep,'{teams,1,label}','"merah"')); raise exception 'duplicate label accepted'; exception when invalid_parameter_value then if sqlerrm<>'INVALID_PREPARATION' then raise; end if; end;
 r:=public.save_club_season_plan(c,s,gen_random_uuid(),1,3,20,5,'',1,days,'Arena',prep);
 if r->>'count' is distinct from '5' or r->>'revision' is distinct from '2' then raise exception 'custom count failed'; end if;
end $$;
reset role;
insert into public.formation_drafts(club_id,season_id,team_slot,points) values('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',3,'[{"x":10,"y":10}]');
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ declare c uuid:='22000000-0000-4000-8000-000000000001'; s uuid:='82000000-0000-4000-8000-000000000001'; begin
 begin perform public.save_club_season_plan(c,s,gen_random_uuid(),2,null,null,null,null,null,null,null); raise exception 'draft silently deleted'; exception when object_not_in_prerequisite_state then if sqlerrm<>'DRAFT_RECONCILIATION_REQUIRED' then raise; end if; end;
end $$;
reset role;
insert into public.club_competitions(club_id,season_id,name,format,duration_minutes,legs) values('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','Synthetic competition','LEAGUE_TABLE',20,1);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin perform public.save_club_season_plan('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',gen_random_uuid(),2,null,null,null,null,null,null,null); raise exception 'competition plan unlocked'; exception when object_not_in_prerequisite_state then if sqlerrm<>'SCHEDULE_LOCKED' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.save_club_season_plan('22000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001',gen_random_uuid(),2,null,null,null,null,null,null,null); raise exception 'member plan accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb)','EXECUTE') then raise exception 'anon grant'; end if;
 if (select count(*) from public.formation_drafts)<>1 then raise exception 'draft lost'; end if;
end $$;
select 'PASS: league plan, official/custom schedule, squad validation, core invariant and draft/competition protection' as result;
rollback;