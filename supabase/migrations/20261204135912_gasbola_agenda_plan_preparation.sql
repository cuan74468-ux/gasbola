-- Internal match planning: typed schedule and bounded, anonymous team preparation.
alter table public.club_agendas
 add column plan_teams integer,
 add column plan_duration_minutes integer,
 add column plan_match_count integer,
 add column plan_format text,
 add column plan_legs integer,
 add column team_preparation jsonb;

-- Enforce the same invariant even when the core agenda RPC changes start time or capacity.
create function gasbola_private.validate_agenda_plan()
returns trigger language plpgsql security invoker set search_path='' as $$
declare t jsonb; label_text text; color_text text; labels text[]:='{}'; clean_teams jsonb:='[]'; expected integer; pp integer;
begin
 if new.plan_teams is null then
  if new.plan_duration_minutes is not null or new.plan_match_count is not null or new.plan_format is not null or new.plan_legs is not null or new.team_preparation is not null then raise exception 'PLAN_REQUIRED' using errcode='22023'; end if;
  return new;
 end if;
 if new.kind<>'INTERNAL_MATCH' or new.plan_teams not between 2 and 8 or new.plan_teams>new.capacity or new.plan_duration_minutes is null or new.plan_duration_minutes not between 5 and 180 or new.plan_match_count is null or new.plan_match_count not between 1 and 120 or new.plan_format is null or new.plan_legs is null or new.plan_legs not between 1 and 2 then raise exception 'INVALID_PLAN' using errcode='22023'; end if;
 if new.plan_format not in ('','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE') or
 (new.plan_format='' and new.plan_legs<>1) or
 (new.plan_format='FRIENDLY' and (new.plan_teams<>2 or new.plan_legs<>1)) or
 (new.plan_format='TROFEO' and (new.plan_teams<>3 or new.plan_legs<>1)) or
 (new.plan_format='FOURFEO' and (new.plan_teams<>4 or new.plan_legs<>1)) or
 (new.plan_format='TOURNAMENT' and (new.plan_teams<3 or new.plan_legs<>1)) then raise exception 'FORMAT_INVALID' using errcode='22023'; end if;
 expected:=new.plan_teams*(new.plan_teams-1)/2*new.plan_legs;
 if new.plan_format<>'' and new.plan_match_count<>expected then raise exception 'FORMAT_INVALID' using errcode='22023'; end if;
 if extract(epoch from (new.starts_at at time zone 'Asia/Jakarta')::time)+new.plan_duration_minutes*new.plan_match_count*60>86400 then raise exception 'PLAN_CROSSES_MIDNIGHT' using errcode='22023'; end if;
 if new.team_preparation is null then return new; end if;
 if jsonb_typeof(new.team_preparation)<>'object' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
 if not (new.team_preparation ?& array['playersPerTeam','teams']) or (new.team_preparation-array['playersPerTeam','teams'])<>'{}'::jsonb or jsonb_typeof(new.team_preparation->'playersPerTeam') is distinct from 'number' or (new.team_preparation->>'playersPerTeam') !~ '^(5|6|7|8|9|10|11)$' or jsonb_typeof(new.team_preparation->'teams') is distinct from 'array' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
 pp:=(new.team_preparation->>'playersPerTeam')::integer;
 if jsonb_array_length(new.team_preparation->'teams')<>new.plan_teams then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
 for t in select value from jsonb_array_elements(new.team_preparation->'teams') loop
  if jsonb_typeof(t)<>'object' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  if not (t ?& array['label','color']) or (t-array['label','color'])<>'{}'::jsonb or jsonb_typeof(t->'label') is distinct from 'string' or jsonb_typeof(t->'color') is distinct from 'string' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  label_text:=btrim(t->>'label'); color_text:=lower(t->>'color');
  if char_length(label_text) not between 2 and 40 or color_text !~ '^#[0-9a-f]{6}$' or lower(label_text)=any(labels) then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  labels:=array_append(labels,lower(label_text)); clean_teams:=clean_teams||jsonb_build_array(jsonb_build_object('label',label_text,'color',color_text));
 end loop;
 new.team_preparation:=jsonb_build_object('playersPerTeam',pp,'teams',clean_teams);
 return new;
end $$;
revoke all on function gasbola_private.validate_agenda_plan() from public,anon,authenticated;
create trigger validate_agenda_plan before insert or update of kind,starts_at,capacity,plan_teams,plan_duration_minutes,plan_match_count,plan_format,plan_legs,team_preparation on public.club_agendas for each row execute function gasbola_private.validate_agenda_plan();

create function gasbola_private.save_agenda_plan(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; ag public.club_agendas%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_expected_revision is null or p_expected_revision<0 or (p_preparation is not null and octet_length(p_preparation::text)>4096) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found or m.role not in ('OWNER','MATCH_ADMIN') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SAVE_AGENDA_PLAN','club',p_club,'agenda',p_agenda,'revision',p_expected_revision,'teams',p_teams,'duration',p_duration,'count',p_count,'format',p_format,'legs',p_legs,'preparation',p_preparation);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if ag.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
 if ag.kind<>'INTERNAL_MATCH' or ag.status<>'OPEN' or ag.archived_at is not null or (ag.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=ag.starts_at) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 -- Do not silently delete saved tactical drafts. An explicit retirement/cleanup workflow is a later slice.
 if exists(select 1 from public.formation_drafts where club_id=p_club and agenda_id=p_agenda and (p_teams is null or team_slot>p_teams or (ag.team_preparation->'playersPerTeam') is distinct from (p_preparation->'playersPerTeam'))) then raise exception 'DRAFT_RECONCILIATION_REQUIRED' using errcode='55000'; end if;
 update public.club_agendas set plan_teams=p_teams,plan_duration_minutes=p_duration,plan_match_count=p_count,plan_format=p_format,plan_legs=p_legs,team_preparation=p_preparation,revision=revision+1 where club_id=p_club and id=p_agenda returning * into ag;
 outcome:=jsonb_build_object('agenda_id',ag.id,'revision',ag.revision,'teams',ag.plan_teams,'duration',ag.plan_duration_minutes,'count',ag.plan_match_count,'format',ag.plan_format,'legs',ag.plan_legs,'preparation',ag.team_preparation);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.save_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb) from public,anon,authenticated;
grant execute on function gasbola_private.save_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb) to authenticated;
create function public.save_club_agenda_plan(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_preparation jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.save_agenda_plan(p_club,p_agenda,p_expected_revision,p_request,p_teams,p_duration,p_count,p_format,p_legs,p_preparation);
$$;
revoke all on function public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb) to authenticated;
comment on function public.save_club_agenda_plan(uuid,uuid,bigint,uuid,integer,integer,integer,text,integer,jsonb) is 'Candidate internal agenda plan and anonymous team preparation; all null clears plan, compatible drafts preserved, incompatible drafts require explicit reconciliation. Not fixture generation or UI integration.';
