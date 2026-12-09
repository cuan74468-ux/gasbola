-- Candidate manual season calendar; existing parent, recovery journal and generation.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF NOT ((select md5(prosrc) from pg_proc where oid='gasbola_private.validate_season_plan()'::regprocedure)='9dcded4924cfb4b951f14ad66c61dd0d' AND (select md5(prosrc) from pg_proc where oid='gasbola_private.save_season_plan(uuid,uuid,uuid,bigint,integer,integer,integer,text,integer,jsonb,text,jsonb)'::regprocedure)='baf61c513234ce624dc59ec493362529' AND (select md5(prosrc) from pg_proc where oid='gasbola_private.generate_competition(uuid,uuid,uuid,uuid,uuid,bigint)'::regprocedure)='a34f24321c81163cd7e5b035460425c1') THEN RAISE EXCEPTION 'MANUAL_CALENDAR_BASELINE_MISMATCH';END IF;END $guard$;
CREATE OR REPLACE FUNCTION gasbola_private.validate_season_plan()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t jsonb; label_text text; color_text text; labels text[]:='{}'; clean_teams jsonb:='[]'; expected integer; pp integer; n_days integer; d jsonb; v_date date; v_time time; v_days jsonb:='[]'; dates date[]:='{}'; i integer; slots integer; manual boolean; had_manual boolean:=false; resets integer; m jsonb; h integer; aw integer; minute_value integer; previous_end integer; day_matches jsonb; total_matches integer:=0; pairs integer[]:=array_fill(0,ARRAY[64]);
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
 -- CANONICAL_MANUAL_SEASON_FIXTURES_V1. A day is either automatic {date,time} or explicit {date,time,matches:[[homeSlot,awaySlot,"HH:MM"],...]}.
 manual:=exists(select 1 from jsonb_array_elements(new.plan_days) x where x ? 'matches');
 select count(*) into resets from jsonb_array_elements(new.plan_days) x where x ? 'resetMatches';
 if TG_OP='UPDATE' then
  had_manual:=exists(select 1 from jsonb_array_elements(coalesce(old.plan_days,'[]'::jsonb)) x where x ? 'matches');
 end if;
 if resets>0 then
  if resets<>1 or manual or not had_manual or new.plan_days->0->'resetMatches' is distinct from 'true'::jsonb then raise exception 'INVALID_MANUAL_RESET' using errcode='22023';end if;
  new.plan_days:=jsonb_set(new.plan_days,'{0}',(new.plan_days->0)-'resetMatches');
 elsif had_manual and not manual then
  raise exception 'MANUAL_PLAN_REQUIRES_EDITOR' using errcode='55000';
 end if;
 if manual then
  for d in select value from jsonb_array_elements(new.plan_days) order by value->>'date' loop
   if jsonb_typeof(d) is distinct from 'object' or not(d ?& array['date','time','matches']) or (d-array['date','time','matches'])<>'{}'::jsonb or jsonb_typeof(d->'date') is distinct from 'string' or jsonb_typeof(d->'time') is distinct from 'string' or (d->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or (d->>'time') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or jsonb_typeof(d->'matches') is distinct from 'array' then raise exception 'INVALID_MANUAL_DAY' using errcode='22023';end if;
   v_date:=(d->>'date')::date;
   if v_date<new.starts_on or v_date>new.ends_on or v_date=any(dates) or jsonb_array_length(d->'matches') not between 1 and 120 then raise exception 'INVALID_MANUAL_DAY' using errcode='22023';end if;
   day_matches:='[]';previous_end:=-1;
   for m in select value from jsonb_array_elements(d->'matches') order by value->>2 loop
    if jsonb_typeof(m) is distinct from 'array' or jsonb_array_length(m)<>3 or jsonb_typeof(m->0) is distinct from 'number' or jsonb_typeof(m->1) is distinct from 'number' or (m->>0)!~'^[1-8]$' or (m->>1)!~'^[1-8]$' or jsonb_typeof(m->2) is distinct from 'string' or (m->>2)!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'INVALID_MANUAL_MATCH' using errcode='22023';end if;
    h:=(m->>0)::integer;aw:=(m->>1)::integer;minute_value:=extract(epoch from (m->>2)::time)::integer/60;
    if h>new.plan_teams or aw>new.plan_teams or h=aw or minute_value<previous_end or minute_value+new.plan_duration_minutes>1440 then raise exception 'INVALID_MANUAL_MATCH' using errcode='22023';end if;
    if previous_end=-1 and m->>2<>d->>'time' then raise exception 'INVALID_MANUAL_DAY' using errcode='22023';end if;
    previous_end:=minute_value+new.plan_duration_minutes;total_matches:=total_matches+1;
    if total_matches>120 then raise exception 'INVALID_MANUAL_MATCH' using errcode='22023';end if;
    pairs[(h-1)*8+aw]:=pairs[(h-1)*8+aw]+1;
    day_matches:=day_matches||jsonb_build_array(m);
   end loop;
   dates:=array_append(dates,v_date);v_days:=v_days||jsonb_build_array(jsonb_build_object('date',v_date,'time',d->>'time','matches',day_matches));
  end loop;
  if total_matches<>new.plan_match_count then raise exception 'MANUAL_MATCH_COUNT' using errcode='22023';end if;
  if new.plan_format<>'' then
   for i in 1..new.plan_teams-1 loop for h in i+1..new.plan_teams loop
    if pairs[(i-1)*8+h]+pairs[(h-1)*8+i]<>new.plan_legs or (new.plan_legs=2 and pairs[(i-1)*8+h]<>1) then raise exception 'MANUAL_FORMAT_PAIRING' using errcode='22023';end if;
   end loop;end loop;
  end if;
 else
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
 end if;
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
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.save_season_plan(p_club uuid, p_season uuid, p_request uuid, p_revision bigint, p_teams integer, p_duration integer, p_count integer, p_format text, p_legs integer, p_days jsonb, p_venue text, p_preparation jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_request is null or p_revision is null or p_revision<0 or octet_length(p_days::text)>8192 or octet_length(p_preparation::text)>4096 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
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
end $function$;

CREATE OR REPLACE FUNCTION gasbola_private.generate_competition(p_club uuid, p_season uuid, p_agenda uuid, p_competition uuid, p_request uuid, p_revision bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; a public.club_agendas%rowtype; prior gasbola_private.attendance_requests%rowtype;
 payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date;
 n integer; cnt integer; dur integer; legs integer; fmt text; venue_text text; name_text text; prep jsonb; days jsonb; pp integer; n_days integer;
 colors text[]:=array['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];
 teams uuid[]:='{}'; ring integer[]; pair_home integer[]:='{}'; pair_away integer[]:='{}'; ring_n integer;
 i integer; j integer; k integer; r integer; h integer; aw integer; idx integer; day_idx integer; slot integer; pair_count integer; start_at timestamptz; d jsonb; manual_entries jsonb; t_id uuid; f_id uuid;
 pool_count integer; player_row record; assigned integer:=0; formation jsonb; points_count integer; team_count integer; position_idx integer;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or (p_season is null)=(p_agenda is null) or p_competition is null or p_request is null or p_revision is null or p_revision<0 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_season is not null then
  select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  n:=s.plan_teams; cnt:=s.plan_match_count; dur:=s.plan_duration_minutes; legs:=s.plan_legs; fmt:=s.plan_format; prep:=s.team_preparation; days:=s.plan_days; venue_text:=s.plan_venue; name_text:=s.name;
 else
  select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  n:=a.plan_teams; cnt:=a.plan_match_count; dur:=a.plan_duration_minutes; legs:=a.plan_legs; fmt:=a.plan_format; prep:=a.team_preparation; venue_text:=a.venue; name_text:='Mabar '||to_char(a.starts_at at time zone 'Asia/Jakarta','DD-MM-YYYY'); days:=jsonb_build_array(jsonb_build_object('date',(a.starts_at at time zone 'Asia/Jakarta')::date,'time',to_char(a.starts_at at time zone 'Asia/Jakarta','HH24:MI')));
 end if;
 payload:=jsonb_build_object('action','COMPETITION_GENERATE','club',p_club,'season',p_season,'agenda',p_agenda,'competition',p_competition,'revision',p_revision);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if coalesce(s.revision,a.revision)<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if (p_season is not null and (s.archived_at is not null or s.cancelled_at is not null or s.ends_on<today)) or (p_agenda is not null and (a.kind<>'INTERNAL_MATCH' or a.status not in ('OPEN','CLOSED') or a.archived_at is not null or (a.starts_at at time zone 'Asia/Jakarta')::date<today)) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions c where c.club_id=p_club and ((p_season is not null and c.season_id=p_season) or (p_agenda is not null and c.agenda_id=p_agenda))) or (p_agenda is not null and exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda)) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if n is null or cnt is null or dur is null or legs is null or fmt is null or days is null then raise exception 'PLAN_REQUIRED' using errcode='55000'; end if;
 if exists(select 1 from jsonb_array_elements(days) x where (x->>'date')::date<today) then raise exception 'SEASON_WINDOW' using errcode='55000'; end if;
 pp:=(prep->>'playersPerTeam')::integer; n_days:=jsonb_array_length(days);
 -- Guest membership overlap guard (also protects imported inconsistent records).
 if p_agenda is not null and exists(select 1 from public.agenda_guests g join public.club_memberships m on m.club_id=g.club_id and m.user_id=g.user_id where g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED' and m.status in ('PENDING','APPROVED')) then raise exception 'GUEST_ACTIVE' using errcode='55000'; end if;
 select count(*) into pool_count from (
  select e.player_id from public.season_entries e join public.club_players pl on (pl.club_id,pl.id)=(e.club_id,e.player_id) where p_season is not null and e.club_id=p_club and e.season_id=p_season and e.status='ACTIVE' and pl.status='APPROVED'
  union all select e.player_id from public.agenda_attendance e join public.club_players pl on (pl.club_id,pl.id)=(e.club_id,e.player_id) where p_agenda is not null and e.club_id=p_club and e.agenda_id=p_agenda and e.status='PRESENT' and pl.status='APPROVED'
  union all select g.id from public.agenda_guests g where p_agenda is not null and g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED'
 ) q;
 if pool_count<n or pool_count>100 then raise exception 'INSUFFICIENT_PARTICIPANTS' using errcode='55000'; end if;
 insert into public.club_competitions(id,club_id,season_id,agenda_id,name,format,duration_minutes,legs,venue,players_per_team) values(p_competition,p_club,p_season,p_agenda,name_text,case when fmt='' then 'CUSTOM' else fmt end,dur,legs,venue_text,pp) on conflict(id) do nothing;
 if not found then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
 for i in 1..n loop
  insert into public.competition_teams(club_id,competition_id,label,color,team_slot) values(p_club,p_competition,coalesce(prep->'teams'->(i-1)->>'label','Tim '||chr(64+i)),coalesce(prep->'teams'->(i-1)->>'color',colors[i]),i) returning id into t_id;
  teams:=array_append(teams,t_id);
 end loop;
 -- Stable pseudo-random shuffle seeded by competition ID, GK first, distribute round robin.
 for player_row in
  select q.* from (
   select pl.id as player_id,null::uuid as guest_id,pl.display_name,e.position from public.season_entries e join public.club_players pl on (pl.club_id,pl.id)=(e.club_id,e.player_id) where p_season is not null and e.club_id=p_club and e.season_id=p_season and e.status='ACTIVE' and pl.status='APPROVED'
   union all select pl.id,null::uuid,pl.display_name,coalesce(e.position,pl.position) from public.agenda_attendance e join public.club_players pl on (pl.club_id,pl.id)=(e.club_id,e.player_id) where p_agenda is not null and e.club_id=p_club and e.agenda_id=p_agenda and e.status='PRESENT' and pl.status='APPROVED'
   union all select null::uuid,g.id,g.display_name,g.position from public.agenda_guests g where p_agenda is not null and g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED'
  ) q order by (q.position='GK') desc, md5(p_competition::text||coalesce(q.player_id,q.guest_id)::text),coalesce(q.player_id,q.guest_id)
 loop
  i:=assigned%n+1; position_idx:=assigned/n; team_count:=(pool_count+n-i)/n;
  select points into formation from public.formation_drafts where club_id=p_club and season_id is not distinct from p_season and agenda_id is not distinct from p_agenda and team_slot=i;
  points_count:=jsonb_array_length(formation);
  insert into public.competition_participants(club_id,competition_id,team_id,player_id,guest_id,display_name,position,formation_x,formation_y)
  values(p_club,p_competition,teams[i],player_row.player_id,player_row.guest_id,player_row.display_name,player_row.position,
   case when points_count=team_count and points_count=pp then (formation->position_idx->>'x')::integer end,
   case when points_count=team_count and points_count=pp then (formation->position_idx->>'y')::integer end);
  assigned:=assigned+1;
 end loop;
 if fmt='' then
  for i in 1..n-1 loop for j in i+1..n loop pair_home:=array_append(pair_home,i); pair_away:=array_append(pair_away,j); end loop; end loop;
 else
  ring:=array(select generate_series(1,n)); if n%2=1 then ring:=array_append(ring,0); end if; ring_n:=cardinality(ring);
  for r in 0..ring_n-2 loop
   for i in 1..ring_n/2 loop
    h:=ring[i]; aw:=ring[ring_n+1-i];
    if h<>0 and aw<>0 then pair_home:=array_append(pair_home,case when r%2=0 then h else aw end); pair_away:=array_append(pair_away,case when r%2=0 then aw else h end); end if;
   end loop;
   ring:=array[ring[1],ring[ring_n]]||ring[2:ring_n-1];
  end loop;
 end if;
 pair_count:=cardinality(pair_home);
 -- CANONICAL_MANUAL_SEASON_FIXTURES_V1: generate exactly the saved ordered fixture list.
 if p_season is not null and exists(select 1 from jsonb_array_elements(days) x where x ? 'matches') then
  select jsonb_agg(jsonb_build_object('date',q->>'date','time',m->>2,'home',m->0,'away',m->1) order by q->>'date',m->>2) into manual_entries from jsonb_array_elements(days) q cross join lateral jsonb_array_elements(q->'matches') m;
  if jsonb_array_length(manual_entries) is distinct from cnt then raise exception 'MANUAL_MATCH_COUNT' using errcode='22023';end if;
 elsif p_agenda is not null and prep ? 'matches' then
  select jsonb_agg(jsonb_build_object('date',(a.starts_at at time zone 'Asia/Jakarta')::date,'time',m->>2,'home',m->0,'away',m->1) order by m->>2) into manual_entries from jsonb_array_elements(prep->'matches') m;
  if jsonb_array_length(manual_entries) is distinct from cnt then raise exception 'MANUAL_MATCH_COUNT' using errcode='22023';end if;
 end if;
 for k in 0..cnt-1 loop
  if manual_entries is not null then
   d:=manual_entries->k;h:=(d->>'home')::integer;aw:=(d->>'away')::integer;start_at:=(((d->>'date')::date+(d->>'time')::time) at time zone 'Asia/Jakarta');
  else
  idx:=k%pair_count+1; h:=pair_home[idx]; aw:=pair_away[idx];
  if (k/pair_count)%2=1 then i:=h; h:=aw; aw:=i; end if;
  if fmt='' then day_idx:=k%n_days; slot:=k/n_days; else day_idx:=k*n_days/cnt; slot:=k-ceil(day_idx::numeric*cnt/n_days)::integer; end if;
  d:=days->day_idx;
  start_at:=case when p_agenda is not null then a.starts_at else (((d->>'date')::date+(d->>'time')::time) at time zone 'Asia/Jakarta') end+make_interval(mins=>slot*dur);
  end if;
  if ((start_at+make_interval(mins=>dur)) at time zone 'Asia/Jakarta') > ((start_at at time zone 'Asia/Jakarta')::date+1)::timestamp then raise exception 'PLAN_CROSSES_MIDNIGHT' using errcode='22023'; end if;
  if exists(select 1 from public.match_fixtures f join public.club_competitions c on (c.club_id,c.id)=(f.club_id,f.competition_id) where f.club_id=p_club and f.status='SCHEDULED' and f.starts_at<start_at+make_interval(mins=>dur) and start_at<f.starts_at+make_interval(mins=>c.duration_minutes)) then raise exception 'SCHEDULE_CONFLICT' using errcode='55000'; end if;
  insert into public.match_fixtures(club_id,competition_id,home_team_id,away_team_id,starts_at,fixture_number,clock_remaining_ms) values(p_club,p_competition,teams[h],teams[aw],start_at,k+1,dur::bigint*60000) returning id into f_id;
  insert into public.fixture_participants(club_id,competition_id,fixture_id,participant_id) select p_club,p_competition,f_id,id from public.competition_participants where club_id=p_club and competition_id=p_competition and team_id in (teams[h],teams[aw]);
 end loop;
 if p_season is not null then
  update public.club_seasons set registration_open=false,revision=revision+1 where club_id=p_club and id=p_season;
 else
  insert into gasbola_private.guest_status_history(club_id,agenda_id,guest_id,actor_id,request_id,previous_status,new_status,guest_revision,action)
   select club_id,agenda_id,id,actor,p_request,status,'REJECTED',revision+1,'REJECT' from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and status='PENDING';
  update public.agenda_guests set status='REJECTED',revision=revision+1 where club_id=p_club and agenda_id=p_agenda and status='PENDING';
  update public.club_agendas set status='CLOSED',guest_open=false,revision=revision+1 where club_id=p_club and id=p_agenda;
 end if;
 outcome:=jsonb_build_object('competition_id',p_competition,'source_revision',p_revision+1,'teams',n,'participants',pool_count,'fixtures',cnt);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $function$;
DO $agenda_guard$ BEGIN IF (select md5(prosrc) from pg_proc where oid='gasbola_private.validate_agenda_plan()'::regprocedure) IS DISTINCT FROM '7dfea635a843600d061bc0b4187f3680' THEN RAISE EXCEPTION 'MANUAL_AGENDA_BASELINE_MISMATCH';END IF;END $agenda_guard$;
CREATE OR REPLACE FUNCTION gasbola_private.validate_agenda_plan()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare t jsonb; label_text text; color_text text; labels text[]:='{}'; clean_teams jsonb:='[]'; expected integer; pp integer; manual jsonb; m jsonb; h integer; aw integer; start_min integer; prev_end integer; clean_matches jsonb:='[]'; pairs integer[]:=array_fill(0,ARRAY[64]); i integer; j integer; had_manual boolean:=false;
begin
 -- CANONICAL_MANUAL_AGENDA_FIXTURES_V1
 if TG_OP='UPDATE' then had_manual:=coalesce(old.team_preparation ? 'matches',false);end if;
 if had_manual and not coalesce(new.team_preparation ? 'matches',false) and not coalesce(new.team_preparation->'resetMatches'='true'::jsonb,false) then raise exception 'MANUAL_PLAN_REQUIRES_EDITOR' using errcode='55000';end if;
 if new.team_preparation ? 'resetMatches' then
  if not had_manual or new.team_preparation->'resetMatches' is distinct from 'true'::jsonb or new.team_preparation ? 'matches' then raise exception 'INVALID_MANUAL_RESET' using errcode='22023';end if;
  new.team_preparation:=new.team_preparation-'resetMatches';
 end if;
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
 if not (new.team_preparation ?& array['playersPerTeam','teams']) or (new.team_preparation-array['playersPerTeam','teams','matches'])<>'{}'::jsonb or jsonb_typeof(new.team_preparation->'playersPerTeam') is distinct from 'number' or (new.team_preparation->>'playersPerTeam') !~ '^(5|6|7|8|9|10|11)$' or jsonb_typeof(new.team_preparation->'teams') is distinct from 'array' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
 pp:=(new.team_preparation->>'playersPerTeam')::integer;
 if jsonb_array_length(new.team_preparation->'teams')<>new.plan_teams then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
 for t in select value from jsonb_array_elements(new.team_preparation->'teams') loop
  if jsonb_typeof(t)<>'object' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  if not (t ?& array['label','color']) or (t-array['label','color'])<>'{}'::jsonb or jsonb_typeof(t->'label') is distinct from 'string' or jsonb_typeof(t->'color') is distinct from 'string' then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  label_text:=btrim(t->>'label'); color_text:=lower(t->>'color');
  if char_length(label_text) not between 2 and 40 or color_text !~ '^#[0-9a-f]{6}$' or lower(label_text)=any(labels) then raise exception 'INVALID_PREPARATION' using errcode='22023'; end if;
  labels:=array_append(labels,lower(label_text)); clean_teams:=clean_teams||jsonb_build_array(jsonb_build_object('label',label_text,'color',color_text));
 end loop;
 manual:=new.team_preparation->'matches';
 if manual is not null then
  if jsonb_typeof(manual) is distinct from 'array' or jsonb_array_length(manual)<>new.plan_match_count then raise exception 'MANUAL_MATCH_COUNT' using errcode='22023';end if;
  prev_end:=ceil(extract(epoch from (new.starts_at at time zone 'Asia/Jakarta')::time)/60)::integer;
  for m in select value from jsonb_array_elements(manual) order by value->>2 loop
   if jsonb_typeof(m) is distinct from 'array' or jsonb_array_length(m)<>3 or jsonb_typeof(m->0) is distinct from 'number' or jsonb_typeof(m->1) is distinct from 'number' or (m->>0)!~'^[1-8]$' or (m->>1)!~'^[1-8]$' or jsonb_typeof(m->2) is distinct from 'string' or (m->>2)!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'INVALID_MANUAL_MATCH' using errcode='22023';end if;
   h:=(m->>0)::integer;aw:=(m->>1)::integer;start_min:=extract(epoch from (m->>2)::time)::integer/60;
   if h>new.plan_teams or aw>new.plan_teams or h=aw or start_min<prev_end or start_min+new.plan_duration_minutes>1440 then raise exception 'INVALID_MANUAL_MATCH' using errcode='22023';end if;
   prev_end:=start_min+new.plan_duration_minutes;pairs[(h-1)*8+aw]:=pairs[(h-1)*8+aw]+1;clean_matches:=clean_matches||jsonb_build_array(m);
  end loop;
  if new.plan_format<>'' then
   for i in 1..new.plan_teams-1 loop for j in i+1..new.plan_teams loop
    if pairs[(i-1)*8+j]+pairs[(j-1)*8+i]<>new.plan_legs or (new.plan_legs=2 and pairs[(i-1)*8+j]<>1) then raise exception 'MANUAL_FORMAT_PAIRING' using errcode='22023';end if;
   end loop;end loop;
  end if;
 end if;
 new.team_preparation:=jsonb_build_object('playersPerTeam',pp,'teams',clean_teams)||case when manual is null then '{}'::jsonb else jsonb_build_object('matches',clean_matches) end;
 return new;
end $function$;
COMMIT;
