-- Schedule editing follows legacy pristine-fixture rules. Removal is limited to unused custom fixtures.
alter table public.club_competitions add column fixture_sequence integer not null default 0 check(fixture_sequence>=0);
create function gasbola_private.edit_fixture_schedule(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_fixture uuid,p_start timestamptz,p_other uuid,p_home uuid,p_away uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.club_competitions%rowtype; f public.match_fixtures%rowtype; other_f public.match_fixtures%rowtype; a public.club_agendas%rowtype; s public.club_seasons%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; old_awards jsonb; affected_dates date[]:='{}'; excluded uuid[]:='{}'; slots timestamptz[]:='{}'; slot timestamptz; local_slot timestamp; today date:=(clock_timestamp() at time zone 'Asia/Jakarta')::date; v_number integer; reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_request is null or p_revision is null or p_revision<0 or p_fixture is null or p_action is null or p_action not in ('RESCHEDULE','SWAP','ADD','REMOVE') or char_length(reason_text) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if (p_action in ('RESCHEDULE','ADD'))<>(p_start is not null) or (p_action='SWAP')<>(p_other is not null) or (p_action='ADD')<>(p_home is not null and p_away is not null) or (p_action<>'ADD' and (p_home is not null or p_away is not null)) or p_other=p_fixture or p_home=p_away then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SCHEDULE_'||p_action,'club',p_club,'competition',p_competition,'fixture',p_fixture,'revision',p_revision,'start',p_start,'other',p_other,'home',p_home,'away',p_away,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if c.season_id is not null then
  select * into s from public.club_seasons where club_id=p_club and id=c.season_id;
  if s.archived_at is not null or s.cancelled_at is not null then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 else select * into a from public.club_agendas where club_id=p_club and id=c.agenda_id;
  if a.archived_at is not null or a.status='CANCELLED' then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 end if;
 if p_action in ('ADD','REMOVE') and c.format<>'CUSTOM' then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if p_action<>'ADD' then
  select * into f from public.match_fixtures where club_id=p_club and competition_id=p_competition and id=p_fixture for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  excluded:=array[p_fixture]; affected_dates:=array[(f.starts_at at time zone 'Asia/Jakarta')::date];
  if p_action='SWAP' then
   select * into other_f from public.match_fixtures where club_id=p_club and competition_id=p_competition and id=p_other for update;
   if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
   excluded:=array_append(excluded,p_other); affected_dates:=array_append(affected_dates,(other_f.starts_at at time zone 'Asia/Jakarta')::date);
   slots:=array[other_f.starts_at,f.starts_at];
  elsif p_action='RESCHEDULE' then slots:=array[p_start]; end if;
  if exists(select 1 from public.match_fixtures mf where mf.id=any(excluded) and (mf.status<>'SCHEDULED' or mf.clock_end_at is not null or (mf.starts_at at time zone 'Asia/Jakarta')::date<today or mf.finalized_at is not null))
   or exists(select 1 from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=any(excluded))
   or exists(select 1 from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=any(excluded) and (played or motm or clean_sheet))
   or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'fixture' in (select v::text from unnest(excluded) v) and ar.payload->>'action' in ('MATCH_START','MATCH_PAUSE','MATCH_RESET','MATCH_FINISH','MATCH_REOPEN')) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
  select jsonb_agg(to_jsonb(mf) order by mf.id) into previous from public.match_fixtures mf where mf.id=any(excluded);
 else
  if exists(select 1 from public.match_fixtures where id=p_fixture) or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'fixture'=p_fixture::text and ar.payload->>'action' in ('SCHEDULE_ADD','SCHEDULE_REMOVE') and ar.result is not null) then raise exception 'FIXTURE_EXISTS' using errcode='55000'; end if;
  if not exists(select 1 from public.match_fixtures where club_id=p_club and competition_id=p_competition and status='SCHEDULED') or (select count(*) from public.match_fixtures where club_id=p_club and competition_id=p_competition)>=120 then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
  if (select count(*) from public.competition_teams where club_id=p_club and competition_id=p_competition and id in(p_home,p_away))<>2 then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
  slots:=array[p_start];
 end if;
 foreach slot in array slots loop
  if not isfinite(slot) then raise exception 'INVALID_SLOT' using errcode='22023'; end if;
  local_slot:=slot at time zone 'Asia/Jakarta';
  if local_slot::date<today or date_trunc('minute',local_slot)<>local_slot or local_slot+make_interval(mins=>c.duration_minutes)>(local_slot::date+1)::timestamp or (c.season_id is not null and (local_slot::date<s.starts_on or local_slot::date>s.ends_on)) or (c.agenda_id is not null and (local_slot::date<>(a.starts_at at time zone 'Asia/Jakarta')::date or slot<a.starts_at)) then raise exception 'INVALID_SLOT' using errcode='22023'; end if;
  if exists(select 1 from public.match_fixtures mf join public.club_competitions co on (co.club_id,co.id)=(mf.club_id,mf.competition_id) where mf.club_id=p_club and not(mf.id=any(excluded)) and mf.starts_at<slot+make_interval(mins=>c.duration_minutes) and slot<mf.starts_at+make_interval(mins=>co.duration_minutes)) then raise exception 'SCHEDULE_CONFLICT' using errcode='55000'; end if;
  affected_dates:=array_append(affected_dates,local_slot::date);
 end loop;
 if p_action='SWAP' and abs(extract(epoch from(f.starts_at-other_f.starts_at)))<c.duration_minutes*60 then raise exception 'SCHEDULE_CONFLICT' using errcode='55000'; end if;
 if p_action='REMOVE' then
  if (select count(*) from public.match_fixtures where club_id=p_club and competition_id=p_competition)<=1 or exists(select 1 from public.fixture_replacements where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
  previous:=jsonb_build_object('fixture',to_jsonb(f),'participants',(select coalesce(jsonb_agg(to_jsonb(fp) order by fp.participant_id),'[]'::jsonb) from public.fixture_participants fp where fp.fixture_id=p_fixture));
 end if;
 select coalesce(jsonb_agg(to_jsonb(sm) order by sm.session_date),'[]'::jsonb) into old_awards from public.competition_session_motm sm where sm.club_id=p_club and sm.competition_id=p_competition and sm.session_date=any(affected_dates);
 delete from public.competition_session_motm where club_id=p_club and competition_id=p_competition and session_date=any(affected_dates);
 select greatest(c.fixture_sequence,coalesce(max(fixture_number),0)) into v_number from public.match_fixtures where club_id=p_club and competition_id=p_competition;
 if p_action='ADD' then
  v_number:=v_number+1;
  insert into public.match_fixtures(id,club_id,competition_id,home_team_id,away_team_id,starts_at,fixture_number,clock_remaining_ms) values(p_fixture,p_club,p_competition,p_home,p_away,p_start,v_number,c.duration_minutes::bigint*60000);
  insert into public.fixture_participants(club_id,competition_id,fixture_id,participant_id) select p_club,p_competition,p_fixture,id from public.competition_participants where club_id=p_club and competition_id=p_competition and team_id in(p_home,p_away) and not is_replacement;
 elsif p_action='REMOVE' then
  delete from public.fixture_participants where fixture_id=p_fixture;
  delete from public.match_fixtures where id=p_fixture;
 elsif p_action='RESCHEDULE' then update public.match_fixtures set starts_at=p_start,revision=revision+1 where id=p_fixture;
 else
  update public.match_fixtures set starts_at=case when id=p_fixture then other_f.starts_at else f.starts_at end,revision=revision+1 where id=any(excluded);
 end if;
 update public.club_competitions set revision=revision+1,fixture_sequence=v_number where club_id=p_club and id=p_competition returning * into c;
 outcome:=jsonb_build_object('competition_id',p_competition,'fixture_id',p_fixture,'action',p_action,'revision',c.revision,'previous',previous,'invalidated_awards',old_awards,'fixtures',(select coalesce(jsonb_agg(to_jsonb(mf) order by mf.starts_at,mf.id),'[]'::jsonb) from public.match_fixtures mf where mf.club_id=p_club and mf.competition_id=p_competition and mf.id in(p_fixture,p_other)));
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.edit_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamptz,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function gasbola_private.edit_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamptz,uuid,uuid,uuid,text) to authenticated;
create function public.edit_club_fixture_schedule(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_fixture uuid,p_start timestamptz default null,p_other uuid default null,p_home uuid default null,p_away uuid default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.edit_fixture_schedule(p_club,p_competition,p_request,p_revision,p_action,p_fixture,p_start,p_other,p_home,p_away,p_reason); $$;
revoke all on function public.edit_club_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamptz,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.edit_club_fixture_schedule(uuid,uuid,uuid,bigint,text,uuid,timestamptz,uuid,uuid,uuid,text) to authenticated;
