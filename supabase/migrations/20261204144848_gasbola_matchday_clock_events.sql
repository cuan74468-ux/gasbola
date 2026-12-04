-- Matchday: official events, server clock and score projection share a fixture revision.
alter table public.match_events add column minute integer check(minute between 0 and 180),
 add column note text not null default '' check(char_length(note)<=180);

create function gasbola_private.manage_matchday(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_event uuid,p_kind text,p_participant uuid,p_assist uuid,p_minute integer,p_note text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.club_competitions%rowtype; f public.match_fixtures%rowtype; e public.match_events%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; v_team uuid; assist_team uuid; v_order integer; v_home integer; v_away integer; v_left bigint; v_end timestamptz; t timestamptz:=statement_timestamp(); note_text text:=coalesce(btrim(p_note),''); reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_fixture is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('START','PAUSE','RESET','ADD','EDIT','VOID') or char_length(note_text)>180 or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action in ('START','PAUSE','RESET','VOID') then
  if p_kind is not null or p_participant is not null or p_assist is not null or p_minute is not null or note_text<>'' or ((p_action='VOID')<>(p_event is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 else
  if p_event is null or p_kind is null or p_kind not in ('GOAL','OWN_GOAL','SAVE') or p_participant is null or (p_assist is not null and (p_kind<>'GOAL' or p_assist=p_participant)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 if p_action in ('EDIT','VOID') and char_length(reason_text)<3 then raise exception 'REASON_REQUIRED' using errcode='22023'; end if;
 -- Same lock order as competition generation/roster retirement.
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into f from public.match_fixtures where club_id=p_club and competition_id=p_competition and id=p_fixture for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','MATCH_'||p_action,'club',p_club,'competition',p_competition,'fixture',p_fixture,'revision',p_revision,'event',p_event,'kind',p_kind,'participant',p_participant,'assist',p_assist,'minute',p_minute,'note',note_text,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if f.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if f.status<>'SCHEDULED' or (c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null))) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 -- Clock is deadline-based; clients render effective remaining time from server timestamp.
 v_left:=case when f.clock_end_at is null then coalesce(f.clock_remaining_ms,c.duration_minutes::bigint*60000) else greatest(0,floor(extract(epoch from (f.clock_end_at-t))*1000)::bigint) end;
 v_end:=case when v_left>0 then f.clock_end_at else null end;
 if p_action='START' then
  if v_left<=0 then raise exception 'CLOCK_EXPIRED' using errcode='55000'; end if;
  if v_end is null then v_end:=t+v_left*interval '1 millisecond'; end if;
 elsif p_action='PAUSE' then v_end:=null;
 elsif p_action='RESET' then v_left:=c.duration_minutes::bigint*60000; v_end:=null;
 else
  select * into e from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and id=p_event for update;
  if p_action='ADD' and e.id is not null then raise exception 'EVENT_EXISTS' using errcode='55000'; end if;
  if p_action in ('EDIT','VOID') and (e.id is null or e.voided_at is not null) then raise exception 'EVENT_NOT_ACTIVE' using errcode='55000'; end if;
  if e.id is not null then previous:=to_jsonb(e); end if;
  if p_action='VOID' then update public.match_events set voided_at=t,revision=revision+1 where id=e.id returning * into e;
  else
   if p_minute is not null and p_minute not between 0 and c.duration_minutes then raise exception 'INVALID_MINUTE' using errcode='22023'; end if;
   select cp.team_id into v_team from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=p_fixture and fp.participant_id=p_participant;
   if not found or v_team not in (f.home_team_id,f.away_team_id) then raise exception 'INVALID_PARTICIPANT' using errcode='22023'; end if;
   if p_assist is not null then
    select cp.team_id into assist_team from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=p_fixture and fp.participant_id=p_assist;
    if not found or assist_team is distinct from v_team then raise exception 'INVALID_ASSIST' using errcode='22023'; end if;
   end if;
   if p_action='ADD' then
    select coalesce(max(event_order),0)+1 into v_order from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture;
    insert into public.match_events(id,club_id,competition_id,fixture_id,participant_id,assist_participant_id,event_type,event_order,minute,note) values(p_event,p_club,p_competition,p_fixture,p_participant,p_assist,p_kind,v_order,p_minute,note_text) on conflict(id) do nothing returning * into e;
    if not found then raise exception 'EVENT_EXISTS' using errcode='55000'; end if;
   else
    update public.match_events set participant_id=p_participant,assist_participant_id=p_assist,event_type=p_kind,minute=p_minute,note=note_text,revision=revision+1 where id=e.id returning * into e;
   end if;
  end if;
 end if;
 -- A score is never independently accepted from a client.
 select count(*) filter(where (me.event_type='GOAL' and cp.team_id=f.home_team_id) or (me.event_type='OWN_GOAL' and cp.team_id=f.away_team_id)),
 count(*) filter(where (me.event_type='GOAL' and cp.team_id=f.away_team_id) or (me.event_type='OWN_GOAL' and cp.team_id=f.home_team_id))
 into v_home,v_away from public.match_events me join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(me.club_id,me.competition_id,me.participant_id)
 where me.club_id=p_club and me.competition_id=p_competition and me.fixture_id=p_fixture and me.voided_at is null;
 update public.match_fixtures set clock_remaining_ms=v_left,clock_end_at=v_end,home_score=v_home,away_score=v_away,revision=revision+1 where id=p_fixture returning * into f;
 update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition;
 outcome:=jsonb_build_object('fixture_id',f.id,'revision',f.revision,'home_score',v_home,'away_score',v_away,'clock_remaining_ms',v_left,'clock_end_at',v_end,'server_at',t,'event',case when p_action in ('ADD','EDIT','VOID') then to_jsonb(e) else null end,'previous_event',previous);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text) to authenticated;
create function public.manage_club_matchday(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_event uuid default null,p_kind text default null,p_participant uuid default null,p_assist uuid default null,p_minute integer default null,p_note text default '',p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_matchday(p_club,p_competition,p_fixture,p_request,p_revision,p_action,p_event,p_kind,p_participant,p_assist,p_minute,p_note,p_reason); $$;
revoke all on function public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text) from public,anon,authenticated;
grant execute on function public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text) to authenticated;
comment on function public.manage_club_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text) is 'Server-clock commands and official event ADD/EDIT/VOID. Fixture revision, private receipt with previous event, derived score. Assist linked to goal, not standalone event. Finalization separate.';
