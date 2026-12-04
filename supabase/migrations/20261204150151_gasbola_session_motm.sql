-- Session award is separate from fixture MOTM; invalidated when a fixture reopens.
create table public.competition_session_motm(
 club_id uuid not null,competition_id uuid not null,session_date date not null,participant_id uuid not null,awarded_at timestamptz not null default now(),
 primary key(club_id,competition_id,session_date),
 foreign key(club_id,competition_id,participant_id) references public.competition_participants(club_id,competition_id,id)
);
create index competition_session_motm_participant_idx on public.competition_session_motm(club_id,competition_id,participant_id);
alter table public.competition_session_motm enable row level security;
revoke all on public.competition_session_motm from public,anon,authenticated;
grant select on public.competition_session_motm to authenticated;
create policy competition_session_motm_member_read on public.competition_session_motm for select to authenticated using(exists(select 1 from public.clubs c where c.id=competition_session_motm.club_id and c.status='APPROVED'));
create function gasbola_private.set_session_motm(p_club uuid,p_competition uuid,p_date date,p_participant uuid,p_request uuid,p_revision bigint,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.club_competitions%rowtype; old public.competition_session_motm%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_date is null or not isfinite(p_date) or p_participant is null or p_request is null or p_revision is null or p_revision<0 or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SESSION_MOTM','club',p_club,'competition',p_competition,'date',p_date,'participant',p_participant,'revision',p_revision,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null)) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if not exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.competition_id=p_competition and (f.starts_at at time zone 'Asia/Jakarta')::date=p_date) or exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.competition_id=p_competition and (f.starts_at at time zone 'Asia/Jakarta')::date=p_date and f.status<>'FINISHED') then raise exception 'SESSION_NOT_FINISHED' using errcode='55000'; end if;
 if not exists(select 1 from public.fixture_participants fp join public.match_fixtures f on (f.club_id,f.competition_id,f.id)=(fp.club_id,fp.competition_id,fp.fixture_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.participant_id=p_participant and fp.played and f.status='FINISHED' and (f.starts_at at time zone 'Asia/Jakarta')::date=p_date) then raise exception 'INVALID_PARTICIPANT' using errcode='22023'; end if;
 select * into old from public.competition_session_motm where club_id=p_club and competition_id=p_competition and session_date=p_date;
 if old.participant_id is not null and old.participant_id<>p_participant and char_length(reason_text)<3 then raise exception 'REASON_REQUIRED' using errcode='22023'; end if;
 insert into public.competition_session_motm(club_id,competition_id,session_date,participant_id) values(p_club,p_competition,p_date,p_participant) on conflict(club_id,competition_id,session_date) do update set participant_id=excluded.participant_id,awarded_at=clock_timestamp();
 update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition returning * into c;
 outcome:=jsonb_build_object('competition_id',p_competition,'session_date',p_date,'participant_id',p_participant,'previous_participant_id',old.participant_id,'revision',c.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.set_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function gasbola_private.set_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) to authenticated;
create function public.set_club_session_motm(p_club uuid,p_competition uuid,p_date date,p_participant uuid,p_request uuid,p_revision bigint,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.set_session_motm(p_club,p_competition,p_date,p_participant,p_request,p_revision,p_reason); $$;
revoke all on function public.set_club_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.set_club_session_motm(uuid,uuid,date,uuid,uuid,bigint,text) to authenticated;
create or replace function gasbola_private.finalize_match(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_played uuid[],p_motm uuid,p_keepers uuid[],p_goals boolean,p_assists boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; c public.club_competitions%rowtype; f public.match_fixtures%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; v_home integer; v_away integer; t timestamptz; left_ms bigint; reason_text text:=coalesce(btrim(p_reason),''); played_ids uuid[]; keeper_ids uuid[];
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_fixture is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('FINISH','REOPEN') or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='FINISH' then
  if p_played is null or cardinality(p_played) not between 2 and 100 or array_ndims(p_played)<>1 or array_position(p_played,null) is not null or cardinality(p_played)<>(select count(distinct v) from unnest(p_played) v) or p_keepers is null or cardinality(p_keepers)>2 or coalesce(array_ndims(p_keepers),1)<>1 or array_position(p_keepers,null) is not null or cardinality(p_keepers)<>(select count(distinct v) from unnest(p_keepers) v) or p_goals is null or p_assists is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
  select array_agg(v order by v) into played_ids from unnest(p_played) v;
  select coalesce(array_agg(v order by v),'{}'::uuid[]) into keeper_ids from unnest(p_keepers) v;
 else
  if p_played is not null or p_motm is not null or coalesce(cardinality(p_keepers),0)<>0 or p_goals is not null or p_assists is not null or char_length(reason_text)<3 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found or (p_action='FINISH' and m.role not in ('OWNER','MATCH_ADMIN')) or (p_action='REOPEN' and m.role<>'OWNER') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into f from public.match_fixtures where club_id=p_club and competition_id=p_competition and id=p_fixture for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','MATCH_'||p_action,'club',p_club,'competition',p_competition,'fixture',p_fixture,'revision',p_revision,'played',played_ids,'motm',p_motm,'keepers',keeper_ids,'goals',p_goals,'assists',p_assists,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if f.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if (p_action='FINISH' and f.status<>'SCHEDULED') or (p_action='REOPEN' and f.status<>'FINISHED') or (c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null))) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 t:=clock_timestamp();
 select jsonb_build_object('fixture',to_jsonb(f),'played',coalesce(jsonb_agg(fp.participant_id order by fp.participant_id) filter(where fp.played),'[]'::jsonb),'keepers',coalesce(jsonb_agg(fp.participant_id order by fp.participant_id) filter(where fp.clean_sheet),'[]'::jsonb),'motm',coalesce(jsonb_agg(fp.participant_id) filter(where fp.motm),'[]'::jsonb)) into previous
 from public.fixture_participants fp where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=p_fixture;
 select count(*) filter(where (me.event_type='GOAL' and cp.team_id=f.home_team_id) or (me.event_type='OWN_GOAL' and cp.team_id=f.away_team_id)),
 count(*) filter(where (me.event_type='GOAL' and cp.team_id=f.away_team_id) or (me.event_type='OWN_GOAL' and cp.team_id=f.home_team_id))
 into v_home,v_away from public.match_events me join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(me.club_id,me.competition_id,me.participant_id)
 where me.club_id=p_club and me.competition_id=p_competition and me.fixture_id=p_fixture and me.voided_at is null;
 if p_action='FINISH' then
  if (select count(*) from public.fixture_participants fp join public.competition_participants cp on (cp.club_id,cp.competition_id,cp.id)=(fp.club_id,fp.competition_id,fp.participant_id) where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=p_fixture and fp.participant_id=any(played_ids) and cp.team_id in (f.home_team_id,f.away_team_id))<>cardinality(played_ids) or (select count(distinct cp.team_id) from public.competition_participants cp where cp.club_id=p_club and cp.competition_id=p_competition and cp.id=any(played_ids))<>2 then raise exception 'INVALID_PLAYED' using errcode='22023'; end if;
  if exists(select 1 from public.match_events me where me.club_id=p_club and me.competition_id=p_competition and me.fixture_id=p_fixture and me.voided_at is null and (not(me.participant_id=any(played_ids)) or (me.assist_participant_id is not null and not(me.assist_participant_id=any(played_ids))))) or (p_motm is not null and not(p_motm=any(played_ids))) then raise exception 'EVENT_OR_MOTM_NOT_PLAYED' using errcode='22023'; end if;
  if not keeper_ids<@played_ids or (select count(distinct cp.team_id) from public.competition_participants cp where cp.club_id=p_club and cp.competition_id=p_competition and cp.id=any(keeper_ids) and cp.position='GK' and ((cp.team_id=f.home_team_id and v_away=0) or (cp.team_id=f.away_team_id and v_home=0)))<>cardinality(keeper_ids) then raise exception 'INVALID_CLEAN_SHEET' using errcode='22023'; end if;
  update public.fixture_participants set played=participant_id=any(played_ids),clean_sheet=participant_id=any(keeper_ids),motm=coalesce(participant_id=p_motm,false) where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture;
  left_ms:=case when f.clock_end_at is null then coalesce(f.clock_remaining_ms,c.duration_minutes::bigint*60000) else greatest(0,floor(extract(epoch from(f.clock_end_at-t))*1000)::bigint) end;
  update public.match_fixtures set status='FINISHED',home_score=v_home,away_score=v_away,clock_end_at=null,clock_remaining_ms=left_ms,career_count_goals=p_goals,career_count_assists=p_assists,finalized_at=t,revision=revision+1 where id=p_fixture returning * into f;
 else
  previous:=previous||jsonb_build_object('session_motm',(select to_jsonb(sm) from public.competition_session_motm sm where sm.club_id=p_club and sm.competition_id=p_competition and sm.session_date=(f.starts_at at time zone 'Asia/Jakarta')::date));
  delete from public.competition_session_motm where club_id=p_club and competition_id=p_competition and session_date=(f.starts_at at time zone 'Asia/Jakarta')::date;
  update public.fixture_participants set played=false,clean_sheet=false,motm=false where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture;
  update public.match_fixtures set status='SCHEDULED',home_score=v_home,away_score=v_away,clock_end_at=null,clock_remaining_ms=c.duration_minutes::bigint*60000,finalized_at=null,revision=revision+1 where id=p_fixture returning * into f;
 end if;
 update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition;
 outcome:=jsonb_build_object('fixture_id',f.id,'status',f.status,'revision',f.revision,'home_score',v_home,'away_score',v_away,'played',played_ids,'keepers',keeper_ids,'motm',p_motm,'finalized_at',f.finalized_at,'previous',previous);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
