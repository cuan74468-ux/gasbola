-- Club defaults affect future official results; existing snapshots are never rewritten.
alter table public.clubs add column career_default_goals boolean not null default true, add column career_default_assists boolean not null default true;
create function gasbola_private.set_career_defaults(p_club uuid,p_request uuid,p_revision bigint,p_goals boolean,p_assists boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.clubs%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; old jsonb;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_revision is null or p_revision<0 or p_goals is null or p_assists is null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 select * into c from public.clubs where id=p_club and status in ('APPROVED','PENDING') for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and role='OWNER' and ((c.status='APPROVED' and status='APPROVED') or (c.status='PENDING' and status='PENDING')) for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','CLUB_CAREER_DEFAULTS','club',p_club,'revision',p_revision,'goals',p_goals,'assists',p_assists);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 old:=jsonb_build_object('goals',c.career_default_goals,'assists',c.career_default_assists);
 update public.clubs set career_default_goals=p_goals,career_default_assists=p_assists,revision=revision+1 where id=p_club returning * into c;
 outcome:=jsonb_build_object('club_id',c.id,'revision',c.revision,'goals',c.career_default_goals,'assists',c.career_default_assists,'previous',old);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.set_career_defaults(uuid,uuid,bigint,boolean,boolean) from public,anon,authenticated;
grant execute on function gasbola_private.set_career_defaults(uuid,uuid,bigint,boolean,boolean) to authenticated;
create function public.set_club_career_defaults(p_club uuid,p_request uuid,p_revision bigint,p_goals boolean,p_assists boolean)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.set_career_defaults(p_club,p_request,p_revision,p_goals,p_assists); $$;
revoke all on function public.set_club_career_defaults(uuid,uuid,bigint,boolean,boolean) from public,anon,authenticated;
grant execute on function public.set_club_career_defaults(uuid,uuid,bigint,boolean,boolean) to authenticated;
create or replace function gasbola_private.finalize_match(p_club uuid,p_competition uuid,p_fixture uuid,p_request uuid,p_revision bigint,p_action text,p_played uuid[],p_motm uuid,p_keepers uuid[],p_goals boolean,p_assists boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; c public.club_competitions%rowtype; f public.match_fixtures%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; v_home integer; v_away integer; t timestamptz; left_ms bigint; reason_text text:=coalesce(btrim(p_reason),''); played_ids uuid[]; keeper_ids uuid[];
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_fixture is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('FINISH','REOPEN') or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='FINISH' then
  if p_played is null or cardinality(p_played) not between 2 and 100 or array_ndims(p_played)<>1 or array_position(p_played,null) is not null or cardinality(p_played)<>(select count(distinct v) from unnest(p_played) v) or p_keepers is null or cardinality(p_keepers)>2 or coalesce(array_ndims(p_keepers),1)<>1 or array_position(p_keepers,null) is not null or cardinality(p_keepers)<>(select count(distinct v) from unnest(p_keepers) v) or ((p_goals is null)<>(p_assists is null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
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
 if p_action='FINISH' and p_goals is null then
  if exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'action'='MATCH_FINISH' and ar.payload->>'fixture'=p_fixture::text and ar.result is not null) then
   p_goals:=f.career_count_goals; p_assists:=f.career_count_assists;
  else select career_default_goals,career_default_assists into p_goals,p_assists from public.clubs where id=p_club; end if;
 end if;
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

create or replace function gasbola_private.record_external_match(p_club uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_for integer,p_against integer,p_players jsonb,p_motm uuid,p_clean_sheet uuid,p_goals boolean,p_assists boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; a public.club_agendas%rowtype; old public.external_match_results%rowtype; prior gasbola_private.attendance_requests%rowtype;
 payload jsonb; outcome jsonb; previous jsonb; x jsonb; facts jsonb:='[]'; ids uuid[]:='{}'; v_id uuid; pl uuid; gs uuid; nm text; pos text; g integer; ast integer; sv integer; og integer; total_g integer:=0; total_a integer:=0; total_og integer:=0; reason_text text:=coalesce(btrim(p_reason),''); t timestamptz;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_revision is null or p_revision<0 or p_for is null or p_for not between 0 and 99 or p_against is null or p_against not between 0 and 99 or ((p_goals is null)<>(p_assists is null)) or jsonb_typeof(p_players) is distinct from 'array' or octet_length(p_players::text)>32768 or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if jsonb_array_length(p_players) not between 1 and 100 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into old from public.external_match_results where club_id=p_club and agenda_id=p_agenda for update;
 payload:=jsonb_build_object('action','EXTERNAL_RESULT','club',p_club,'agenda',p_agenda,'revision',p_revision,'score_for',p_for,'score_against',p_against,'players',p_players,'motm',p_motm,'clean_sheet',p_clean_sheet,'goals',p_goals,'assists',p_assists,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if old.agenda_id is not null and m.role<>'OWNER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if old.agenda_id is not null and char_length(reason_text)<3 then raise exception 'REASON_REQUIRED' using errcode='22023'; end if;
 if a.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if a.kind<>'EXTERNAL_MATCH' or a.archived_at is not null or a.status not in ('OPEN','CLOSED') or (a.starts_at at time zone 'Asia/Jakarta')::date>(statement_timestamp() at time zone 'Asia/Jakarta')::date or exists(select 1 from public.club_competitions c where c.club_id=p_club and c.agenda_id=p_agenda) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if p_goals is null then
  if old.agenda_id is not null then p_goals:=old.career_count_goals; p_assists:=old.career_count_assists;
  else select career_default_goals,career_default_assists into p_goals,p_assists from public.clubs where id=p_club; end if;
 end if;
 for x in select value from jsonb_array_elements(p_players) loop
  if jsonb_typeof(x) is distinct from 'object' then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  if not(x ?& array['id','goals','assists','saves','own_goals']) or (x-array['id','goals','assists','saves','own_goals'])<>'{}'::jsonb or jsonb_typeof(x->'id') is distinct from 'string' or exists(select 1 from unnest(array['goals','assists','saves','own_goals']) k where jsonb_typeof(x->k) is distinct from 'number' or (x->>k)!~'^[0-9]{1,3}$') then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  begin v_id:=(x->>'id')::uuid; exception when invalid_text_representation then raise exception 'INVALID_PLAYER' using errcode='22023'; end;
  if v_id=any(ids) then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  g:=(x->>'goals')::integer; ast:=(x->>'assists')::integer; sv:=(x->>'saves')::integer; og:=(x->>'own_goals')::integer;
  if g>99 or ast>99 or sv>999 or og>99 then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  pl:=null; gs:=null; nm:=null; pos:=null;
  -- Prefer prior official identity snapshot on correction; otherwise validate actual attendance.
  select ep.player_id,ep.guest_id,ep.display_name,ep.player_position into pl,gs,nm,pos from public.external_match_players ep where ep.club_id=p_club and ep.agenda_id=p_agenda and ep.identity_id=v_id;
  if not found then
   select cp.id,null::uuid,cp.display_name,coalesce(r.position,cp.position) into pl,gs,nm,pos from public.agenda_attendance r join public.club_players cp on(cp.club_id,cp.id)=(r.club_id,r.player_id) where r.club_id=p_club and r.agenda_id=p_agenda and r.player_id=v_id and r.status='PRESENT' and cp.status='APPROVED';
   if not found then select null::uuid,ag.id,ag.display_name,ag.position into pl,gs,nm,pos from public.agenda_guests ag where ag.club_id=p_club and ag.agenda_id=p_agenda and ag.id=v_id and ag.status='APPROVED'; end if;
  end if;
  if nm is null then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  if p_clean_sheet=v_id and (p_against<>0 or pos<>'GK') then raise exception 'INVALID_CLEAN_SHEET' using errcode='22023'; end if;
  ids:=array_append(ids,v_id); total_g:=total_g+g; total_a:=total_a+ast; total_og:=total_og+og;
  facts:=facts||jsonb_build_array(jsonb_build_object('identity_id',v_id,'player_id',pl,'guest_id',gs,'display_name',nm,'player_position',pos,'goals',g,'assists',ast,'saves',sv,'own_goals',og,'motm',coalesce(p_motm=v_id,false),'clean_sheet',coalesce(p_clean_sheet=v_id,false)));
 end loop;
 if total_g>p_for or total_og>p_against or total_a>total_g or exists(select 1 from jsonb_array_elements(facts) v where (v->>'assists')::integer>total_g-(v->>'goals')::integer) or (p_motm is not null and not(p_motm=any(ids))) or (p_clean_sheet is not null and not(p_clean_sheet=any(ids))) then raise exception 'INVALID_TOTALS' using errcode='22023'; end if;
 if old.agenda_id is not null then
  select jsonb_build_object('result',to_jsonb(old),'players',coalesce(jsonb_agg(to_jsonb(ep) order by ep.identity_id),'[]'::jsonb)) into previous from public.external_match_players ep where ep.club_id=p_club and ep.agenda_id=p_agenda;
 end if;
 t:=clock_timestamp();
 insert into public.external_match_results(club_id,agenda_id,score_for,score_against,career_count_goals,career_count_assists) values(p_club,p_agenda,p_for,p_against,p_goals,p_assists)
 on conflict(club_id,agenda_id) do update set score_for=excluded.score_for,score_against=excluded.score_against,career_count_goals=excluded.career_count_goals,career_count_assists=excluded.career_count_assists,corrected_at=t,revision=external_match_results.revision+1;
 delete from public.external_match_players where club_id=p_club and agenda_id=p_agenda;
 insert into public.external_match_players(club_id,agenda_id,identity_id,player_id,guest_id,display_name,player_position,goals,assists,saves,own_goals,motm,clean_sheet)
 select p_club,p_agenda,v.identity_id,v.player_id,v.guest_id,v.display_name,v.player_position,v.goals,v.assists,v.saves,v.own_goals,v.motm,v.clean_sheet from jsonb_to_recordset(facts) v(identity_id uuid,player_id uuid,guest_id uuid,display_name text,player_position text,goals integer,assists integer,saves integer,own_goals integer,motm boolean,clean_sheet boolean);
 insert into gasbola_private.guest_status_history(club_id,agenda_id,guest_id,actor_id,request_id,previous_status,new_status,guest_revision,action)
 select club_id,agenda_id,id,actor,p_request,status,'REJECTED',revision+1,'REJECT' from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and status='PENDING';
 update public.agenda_guests set status='REJECTED',revision=revision+1 where club_id=p_club and agenda_id=p_agenda and status='PENDING';
 update public.club_agendas set status='CLOSED',guest_open=false,revision=revision+1 where club_id=p_club and id=p_agenda returning * into a;
 outcome:=jsonb_build_object('agenda_id',p_agenda,'revision',a.revision,'score_for',p_for,'score_against',p_against,'players',facts,'previous',previous);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
create or replace function public.record_club_external_match(p_club uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_for integer,p_against integer,p_players jsonb,p_motm uuid default null,p_clean_sheet uuid default null,p_goals boolean default null,p_assists boolean default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.record_external_match(p_club,p_agenda,p_request,p_revision,p_for,p_against,p_players,p_motm,p_clean_sheet,p_goals,p_assists,p_reason); $$;
comment on function public.finalize_club_match(uuid,uuid,uuid,uuid,bigint,text,uuid[],uuid,uuid[],boolean,boolean,text) is 'Explicit paired flags or club defaults on first finish; omitted flags on refinalization preserve prior result flags. Reopen retains prior audit.';
comment on function public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text) is 'Explicit paired career flags or club defaults on initial result; omitted flags on correction preserve previous flags.';
