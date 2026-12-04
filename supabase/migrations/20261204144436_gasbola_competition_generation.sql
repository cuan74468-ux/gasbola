-- Generate one competition per source, atomically snapshot teams, participants and fixtures.
alter table public.club_competitions add column venue text check(char_length(btrim(venue)) between 1 and 160),
 add column players_per_team integer check(players_per_team between 5 and 11);
create unique index competition_single_season on public.club_competitions(club_id,season_id) where season_id is not null;
create unique index competition_single_agenda on public.club_competitions(club_id,agenda_id) where agenda_id is not null;
alter table public.competition_teams add column team_slot integer check(team_slot between 1 and 8);
create unique index competition_team_slot_unique on public.competition_teams(club_id,competition_id,team_slot);
alter table public.competition_participants add column formation_x integer, add column formation_y integer,
 add constraint participant_formation_pair check((formation_x is null and formation_y is null) or (formation_x is not null and formation_y is not null and formation_x between 5 and 95 and formation_y between 5 and 95));
alter table public.match_fixtures add column fixture_number integer check(fixture_number>0);
create unique index competition_fixture_number_unique on public.match_fixtures(club_id,competition_id,fixture_number);

create function gasbola_private.generate_competition(p_club uuid,p_season uuid,p_agenda uuid,p_competition uuid,p_request uuid,p_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; a public.club_agendas%rowtype; prior gasbola_private.attendance_requests%rowtype;
 payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date;
 n integer; cnt integer; dur integer; legs integer; fmt text; venue_text text; name_text text; prep jsonb; days jsonb; pp integer; n_days integer;
 colors text[]:=array['#db3030','#2864d8','#d9a500','#14804b','#9b4ccd','#e77925','#333333','#888888'];
 teams uuid[]:='{}'; ring integer[]; pair_home integer[]:='{}'; pair_away integer[]:='{}'; ring_n integer;
 i integer; j integer; k integer; r integer; h integer; aw integer; idx integer; day_idx integer; slot integer; pair_count integer; start_at timestamptz; d jsonb; t_id uuid; f_id uuid;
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
 for k in 0..cnt-1 loop
  idx:=k%pair_count+1; h:=pair_home[idx]; aw:=pair_away[idx];
  if (k/pair_count)%2=1 then i:=h; h:=aw; aw:=i; end if;
  if fmt='' then day_idx:=k%n_days; slot:=k/n_days; else day_idx:=k*n_days/cnt; slot:=k-ceil(day_idx::numeric*cnt/n_days)::integer; end if;
  d:=days->day_idx;
  start_at:=case when p_agenda is not null then a.starts_at else (((d->>'date')::date+(d->>'time')::time) at time zone 'Asia/Jakarta') end+make_interval(mins=>slot*dur);
  if (start_at+make_interval(mins=>dur) at time zone 'Asia/Jakarta') > ((start_at at time zone 'Asia/Jakarta')::date+1)::timestamp then raise exception 'PLAN_CROSSES_MIDNIGHT' using errcode='22023'; end if;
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
end $$;
revoke all on function gasbola_private.generate_competition(uuid,uuid,uuid,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function gasbola_private.generate_competition(uuid,uuid,uuid,uuid,uuid,bigint) to authenticated;
create function public.generate_club_competition(p_club uuid,p_season uuid,p_agenda uuid,p_competition uuid,p_request uuid,p_revision bigint)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.generate_competition(p_club,p_season,p_agenda,p_competition,p_request,p_revision); $$;
revoke all on function public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint) to authenticated;
comment on function public.generate_club_competition(uuid,uuid,uuid,uuid,uuid,bigint) is 'Generate from saved plan only; atomic eligible pool, deterministic GK-first assignment, round-robin/custom schedule, collision checks, fixture participants and source closure. No match events yet.';
