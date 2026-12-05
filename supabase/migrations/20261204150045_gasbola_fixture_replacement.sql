-- Pre-match replacement, not a live substitution. Retain original squad and identity snapshots.
alter table public.competition_participants add column is_replacement boolean not null default false;
create table public.fixture_replacements(
 club_id uuid not null, competition_id uuid not null, fixture_id uuid not null,
 original_participant_id uuid not null, replacement_participant_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(club_id,competition_id,fixture_id,original_participant_id),
 unique(club_id,competition_id,fixture_id,replacement_participant_id),
 foreign key(club_id,competition_id,fixture_id) references public.match_fixtures(club_id,competition_id,id),
 foreign key(club_id,competition_id,original_participant_id) references public.competition_participants(club_id,competition_id,id),
 foreign key(club_id,competition_id,replacement_participant_id) references public.competition_participants(club_id,competition_id,id),
 check(original_participant_id<>replacement_participant_id)
);
create index fixture_replacements_original_idx on public.fixture_replacements(club_id,competition_id,original_participant_id);
create index fixture_replacements_replacement_idx on public.fixture_replacements(club_id,competition_id,replacement_participant_id);
alter table public.fixture_replacements enable row level security;
revoke all on public.fixture_replacements from public,anon,authenticated;
grant select on public.fixture_replacements to authenticated;
create policy fixture_replacements_member_read on public.fixture_replacements for select to authenticated using(exists(select 1 from public.clubs c where c.id=fixture_replacements.club_id and c.status='APPROVED'));
create function gasbola_private.manage_fixture_replacement(p_club uuid,p_competition uuid,p_fixture uuid,p_original uuid,p_request uuid,p_revision bigint,p_action text,p_player uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.club_competitions%rowtype; f public.match_fixtures%rowtype; orig public.competition_participants%rowtype; repl public.competition_participants%rowtype; pl public.club_players%rowtype; old public.fixture_replacements%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; current_id uuid; reason_text text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_fixture is null or p_original is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('REPLACE','UNDO') or (p_action='REPLACE')<>(p_player is not null) or char_length(reason_text) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into f from public.match_fixtures where club_id=p_club and competition_id=p_competition and id=p_fixture for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','FIXTURE_'||p_action,'club',p_club,'competition',p_competition,'fixture',p_fixture,'original',p_original,'player',p_player,'revision',p_revision,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if f.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if c.season_id is null or f.status<>'SCHEDULED' or (f.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date or f.clock_end_at is not null or exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null)) or exists(select 1 from public.match_events where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture) or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'fixture'=p_fixture::text and ar.payload->>'action' in ('MATCH_START','MATCH_PAUSE','MATCH_RESET','MATCH_FINISH','MATCH_REOPEN')) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 select * into orig from public.competition_participants where club_id=p_club and competition_id=p_competition and id=p_original and not is_replacement and team_id in (f.home_team_id,f.away_team_id);
 if not found or orig.player_id is null then raise exception 'INVALID_PARTICIPANT' using errcode='22023'; end if;
 select * into old from public.fixture_replacements where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and original_participant_id=p_original;
 current_id:=coalesce(old.replacement_participant_id,p_original);
 if not exists(select 1 from public.fixture_participants fp where fp.club_id=p_club and fp.competition_id=p_competition and fp.fixture_id=p_fixture and fp.participant_id=current_id and not fp.played and not fp.motm and not fp.clean_sheet) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if p_action='UNDO' then
  if old.original_participant_id is null then raise exception 'REPLACEMENT_NOT_FOUND' using errcode='55000'; end if;
  if not exists(select 1 from public.club_players where club_id=p_club and id=orig.player_id and status='APPROVED') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  delete from public.fixture_replacements where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and original_participant_id=p_original;
  delete from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and participant_id=current_id;
  insert into public.fixture_participants(club_id,competition_id,fixture_id,participant_id) values(p_club,p_competition,p_fixture,p_original);
 else
  select * into pl from public.club_players where club_id=p_club and id=p_player and status='APPROVED' for share;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if (orig.position='GK')<>(pl.position='GK') then raise exception 'SEASON_POSITION_FULL' using errcode='55000'; end if;
  if exists(select 1 from public.season_entries where club_id=p_club and season_id=c.season_id and player_id=p_player and status in ('ABSENT','REPLACED','WITHDRAWN')) then raise exception 'INVALID_PARTICIPANT' using errcode='22023'; end if;
  select * into repl from public.competition_participants where club_id=p_club and competition_id=p_competition and player_id=p_player;
  if repl.id is not null and (not repl.is_replacement or repl.team_id<>orig.team_id or repl.position<>pl.position) then raise exception 'REPLACEMENT_TEAM_CONFLICT' using errcode='55000'; end if;
  if repl.id is not null and exists(select 1 from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and participant_id=repl.id) then raise exception 'REPLACEMENT_ALREADY_IN_FIXTURE' using errcode='55000'; end if;
  if repl.id is null then
   insert into public.competition_participants(club_id,competition_id,team_id,player_id,display_name,position,is_replacement) values(p_club,p_competition,orig.team_id,p_player,pl.display_name,pl.position,true) returning * into repl;
  end if;
  delete from public.fixture_participants where club_id=p_club and competition_id=p_competition and fixture_id=p_fixture and participant_id=current_id;
  insert into public.fixture_participants(club_id,competition_id,fixture_id,participant_id) values(p_club,p_competition,p_fixture,repl.id);
  insert into public.fixture_replacements(club_id,competition_id,fixture_id,original_participant_id,replacement_participant_id) values(p_club,p_competition,p_fixture,p_original,repl.id) on conflict(club_id,competition_id,fixture_id,original_participant_id) do update set replacement_participant_id=excluded.replacement_participant_id,created_at=statement_timestamp();
 end if;
 update public.match_fixtures set revision=revision+1 where id=p_fixture returning * into f;
 update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition;
 outcome:=jsonb_build_object('fixture_id',f.id,'revision',f.revision,'original_participant_id',p_original,'replacement_participant_id',repl.id,'previous_replacement',old.replacement_participant_id,'active_participant_id',coalesce(repl.id,p_original));
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text) to authenticated;
create function public.manage_club_fixture_replacement(p_club uuid,p_competition uuid,p_fixture uuid,p_original uuid,p_request uuid,p_revision bigint,p_action text,p_player uuid default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_fixture_replacement(p_club,p_competition,p_fixture,p_original,p_request,p_revision,p_action,p_player,p_reason); $$;
revoke all on function public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text) to authenticated;
comment on function public.manage_club_fixture_replacement(uuid,uuid,uuid,uuid,uuid,bigint,text,uuid,text) is 'Pre-match season fixture replacement/undo; immutable base squad and snapshot, fixture participant swap only before any match activity. Existing substitute snapshot reusable on same team only.';
