-- League plan with bounded multi-day schedule and core season invariant.
alter table public.club_seasons add column plan_teams integer, add column plan_duration_minutes integer, add column plan_match_count integer, add column plan_format text, add column plan_legs integer, add column plan_days jsonb, add column plan_venue text, add column team_preparation jsonb;
create function gasbola_private.validate_season_plan()
returns trigger language plpgsql security invoker set search_path='' as $$
declare t jsonb; label_text text; color_text text; labels text[]:='{}'; clean_teams jsonb:='[]'; expected integer; pp integer; n_days integer; d jsonb; v_date date; v_time time; v_days jsonb:='[]'; dates date[]:='{}'; i integer; slots integer;
begin
 if new.plan_teams is null then
  if new.plan_duration_minutes is not null or new.plan_match_count is not null or new.plan_format is not null or new.plan_legs is not null or new.team_preparation is not null or new.plan_days is not null or new.plan_venue is not null then raise exception 'PLAN_REQUIRED' using errcode='22023'; end if;
  return new;
 end if;
 if new.plan_teams not between 2 and 8 or new.plan_teams>new.capacity or new.plan_duration_minutes is null or new.plan_duration_minutes not between 5 and 180 or new.plan_match_count is null or new.plan_match_count not between 1 and 120 or new.plan_format is null or new.plan_legs is null or new.plan_legs not between 1 and 2 then raise exception 'INVALID_PLAN' using errcode='22023'; end if;
 if new.plan_format not in ('','FRIENDLY','TROFEO','FOURFEO','TOURNAMENT','LEAGUE_TABLE') or
 (new.plan_format='' and new.plan_legs<>1) or
 (new.plan_format='FRIENDLY' and (new.plan_teams<>2 or new.plan_legs<>1)) or
 (new.plan_format='TROFEO' and (new.plan_teams<>3 or new.plan_legs<>1)) or
 (new.plan_format='FOURFEO' and (new.plan_teams<>4 or new.plan_legs<>1)) or
 (new.plan_format='TOURNAMENT' and (new.plan_teams<3 or new.plan_legs<>1)) then raise exception 'FORMAT_INVALID' using errcode='22023'; end if;
 expected:=new.plan_teams*(new.plan_teams-1)/2*new.plan_legs;
 if new.plan_format<>'' and new.plan_match_count<>expected then raise exception 'FORMAT_INVALID' using errcode='22023'; end if;
 if new.plan_venue is null or char_length(btrim(new.plan_venue)) not between 1 and 80 or jsonb_typeof(new.plan_days) is distinct from 'array' then raise exception 'INVALID_PLAN' using errcode='22023'; end if;
 n_days:=jsonb_array_length(new.plan_days);
 if n_days not between 1 and 31 or n_days>new.plan_match_count then raise exception 'INVALID_PLAN' using errcode='22023'; end if;
 for d in select value from jsonb_array_elements(new.plan_days) order by value->>'date' loop
  if jsonb_typeof(d) is distinct from 'object' then raise exception 'INVALID_PLAN_DAY' using errcode='22023'; end if;
  if not(d ?& array['date','time']) or (d-array['date','time'])<>'{}'::jsonb or jsonb_typeof(d->'date') is distinct from 'string' or jsonb_typeof(d->'time') is distinct from 'string' or (d->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (d->>'time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'INVALID_PLAN_DAY' using errcode='22023'; end if;
  begin v_date:=(d->>'date')::date; v_time:=(d->>'time')::time; exception when datetime_field_overflow or invalid_datetime_format then raise exception 'INVALID_PLAN_DAY' using errcode='22023'; end;
  if v_date<new.starts_on or v_date>new.ends_on or v_date=any(dates) then raise exception 'INVALID_PLAN_DAY' using errcode='22023'; end if;
  i:=cardinality(dates);
  if new.plan_format='' then slots:=(new.plan_match_count+n_days-1-i)/n_days;
  else slots:=ceil((i+1)::numeric*new.plan_match_count/n_days)-ceil(i::numeric*new.plan_match_count/n_days); end if;
  if extract(epoch from v_time)+slots*new.plan_duration_minutes*60>86400 then raise exception 'PLAN_CROSSES_MIDNIGHT' using errcode='22023'; end if;
  dates:=array_append(dates,v_date); v_days:=v_days||jsonb_build_array(jsonb_build_object('date',v_date,'time',to_char(v_time,'HH24:MI')));
 end loop;
 new.plan_days:=v_days; new.plan_venue:=btrim(new.plan_venue);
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
revoke all on function gasbola_private.validate_season_plan() from public,anon,authenticated;
create trigger validate_season_plan before insert or update of starts_on,ends_on,capacity,plan_teams,plan_duration_minutes,plan_match_count,plan_format,plan_legs,plan_days,plan_venue,team_preparation on public.club_seasons for each row execute function gasbola_private.validate_season_plan();
create function gasbola_private.save_season_plan(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_request is null or p_revision is null or p_revision<0 or octet_length(p_days::text)>4096 or octet_length(p_preparation::text)>4096 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SAVE_SEASON_PLAN','club',p_club,'season',p_season,'revision',p_revision,'teams',p_teams,'duration',p_duration,'count',p_count,'format',p_format,'legs',p_legs,'days',p_days,'venue',p_venue,'preparation',p_preparation);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if s.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if s.archived_at is not null or s.cancelled_at is not null or s.ends_on<today then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and season_id=p_season) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if exists(select 1 from public.formation_drafts where club_id=p_club and season_id=p_season and (p_teams is null or team_slot>p_teams or (s.team_preparation->'playersPerTeam') is distinct from (p_preparation->'playersPerTeam'))) then raise exception 'DRAFT_RECONCILIATION_REQUIRED' using errcode='55000'; end if;
 update public.club_seasons set plan_teams=p_teams,plan_duration_minutes=p_duration,plan_match_count=p_count,plan_format=p_format,plan_legs=p_legs,plan_days=p_days,plan_venue=p_venue,team_preparation=p_preparation,revision=revision+1 where club_id=p_club and id=p_season returning * into s;
 if exists(select 1 from jsonb_array_elements(s.plan_days) d where (d->>'date')::date<today) then raise exception 'INVALID_PLAN_DAY' using errcode='22023'; end if;
 outcome:=jsonb_build_object('season_id',s.id,'revision',s.revision,'teams',s.plan_teams,'duration',s.plan_duration_minutes,'count',s.plan_match_count,'format',s.plan_format,'legs',s.plan_legs,'days',s.plan_days,'venue',s.plan_venue,'preparation',s.team_preparation);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.save_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function gasbola_private.save_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb) to authenticated;
create function public.save_club_season_plan(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_teams integer,p_duration integer,p_count integer,p_format text,p_legs integer,p_days jsonb,p_venue text,p_preparation jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.save_season_plan(p_club,p_season,p_request,p_revision,p_teams,p_duration,p_count,p_format,p_legs,p_days,p_venue,p_preparation); $$;
revoke all on function public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb) to authenticated;
comment on function public.save_club_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb) is 'Multi-day league plan and anonymous squad preparation, legacy slot allocation and midnight validation. Not fixture generation.';
