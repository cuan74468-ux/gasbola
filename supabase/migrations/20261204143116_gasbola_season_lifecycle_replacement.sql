-- Season lifecycle and replacement transactions, using the existing club lock and private receipts.
alter table public.season_entries add column replacement_player_id uuid,
 add constraint season_entry_replacement_fk foreign key(club_id,season_id,replacement_player_id) references public.season_entries(club_id,season_id,player_id),
 add constraint season_entry_replacement_state check((status='REPLACED')=(replacement_player_id is not null) and (replacement_player_id is null or replacement_player_id<>player_id));
create index season_entry_replacement_idx on public.season_entries(club_id,season_id,replacement_player_id) where replacement_player_id is not null;

create function gasbola_private.set_season_state(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_action text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; v_reason text:=coalesce(btrim(p_reason),''); linked boolean; completed boolean;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('CLOSE','REOPEN','CANCEL','ARCHIVE','UNARCHIVE') or char_length(v_reason)>180 or (p_action in ('CANCEL','ARCHIVE','UNARCHIVE') and char_length(v_reason)<3) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SEASON_STATE_'||p_action,'club',p_club,'season',p_season,'revision',p_revision,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if s.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 select exists(select 1 from public.club_competitions c where c.club_id=p_club and c.season_id=p_season) into linked;
 completed:=linked and not exists(select 1 from public.club_competitions c where c.club_id=p_club and c.season_id=p_season and (not exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.competition_id=c.id) or exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.competition_id=c.id and f.status<>'FINISHED')));
 if linked and p_action<>'CLOSE' and not(p_action in ('ARCHIVE','UNARCHIVE') and completed and s.cancelled_at is null) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if p_action='CLOSE' then
  if s.archived_at is not null or s.cancelled_at is not null or not s.registration_open then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  s.registration_open:=false;
 elsif p_action='REOPEN' then
  if s.archived_at is not null or s.cancelled_at is not null or s.registration_open or today>coalesce(s.registration_ends_on,s.ends_on) or exists(select 1 from public.club_seasons where club_id=p_club and id<>p_season and registration_open) then raise exception 'SEASON_WINDOW' using errcode='55000'; end if;
  s.registration_open:=true;
 elsif p_action='CANCEL' then
  if s.archived_at is not null or s.cancelled_at is not null then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  s.registration_open:=false; s.cancelled_at:=statement_timestamp();
 elsif p_action='ARCHIVE' then
  if s.archived_at is not null then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  s.registration_open:=false; s.archived_at:=statement_timestamp();
  if not linked then s.cancelled_at:=coalesce(s.cancelled_at,statement_timestamp()); end if;
 else
  if s.archived_at is null and s.cancelled_at is null then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  -- Legacy season unarchive also clears cancellation; registration stays closed and all history stays.
  s.registration_open:=false; s.archived_at:=null; s.cancelled_at:=null;
 end if;
 update public.club_seasons set registration_open=s.registration_open,archived_at=s.archived_at,cancelled_at=s.cancelled_at,revision=revision+1 where club_id=p_club and id=p_season returning * into s;
 outcome:=jsonb_build_object('season_id',s.id,'revision',s.revision,'registration_open',s.registration_open,'archived_at',s.archived_at,'cancelled_at',s.cancelled_at,'completed_competition',completed);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.set_season_state(uuid,uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.set_season_state(uuid,uuid,uuid,bigint,text,text) to authenticated;
create function public.set_club_season_state(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_action text,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.set_season_state(p_club,p_season,p_request,p_revision,p_action,p_reason); $$;
revoke all on function public.set_club_season_state(uuid,uuid,uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.set_club_season_state(uuid,uuid,uuid,bigint,text,text) to authenticated;

create function gasbola_private.manage_season_absence(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_action text,p_replacement uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; e public.season_entries%rowtype; pl public.club_players%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; replacement_result jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; v_reason text:=coalesce(btrim(p_reason),''); used integer; keepers integer; previous_status text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_player is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('ABSENCE','REPLACE','RESTORE') or char_length(v_reason) not between 3 and 180 or (p_replacement is not null and p_replacement=p_player) or (p_action='REPLACE' and p_replacement is null) or (p_action='RESTORE' and p_replacement is not null) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into e from public.season_entries where club_id=p_club and season_id=p_season and player_id=p_player for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SEASON_'||p_action,'club',p_club,'season',p_season,'player',p_player,'replacement',p_replacement,'revision',p_revision,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if s.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if s.archived_at is not null or s.cancelled_at is not null or today>s.ends_on then raise exception 'SEASON_WINDOW' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and season_id=p_season) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 previous_status:=e.status;
 if (p_action='ABSENCE' and e.status<>'ACTIVE') or (p_action in ('REPLACE','RESTORE') and e.status<>'ABSENT') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if p_action='RESTORE' then
  select * into pl from public.club_players where club_id=p_club and id=p_player and status='APPROVED';
  if not found then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  select count(*),count(*) filter(where position='GK') into used,keepers from public.season_entries where club_id=p_club and season_id=p_season and status='ACTIVE';
  if used>=s.capacity then raise exception 'SEASON_FULL' using errcode='55000'; end if;
  if s.goalkeeper_capacity is not null and ((e.position='GK' and keepers>=s.goalkeeper_capacity) or (e.position<>'GK' and used-keepers>=s.capacity-s.goalkeeper_capacity)) then raise exception 'SEASON_POSITION_FULL' using errcode='55000'; end if;
  update public.season_entries set status='ACTIVE' where club_id=p_club and season_id=p_season and player_id=p_player returning * into e;
 else
  update public.season_entries set status='ABSENT' where club_id=p_club and season_id=p_season and player_id=p_player returning * into e;
  if p_replacement is not null then
   replacement_result:=gasbola_private.manage_season_entry(p_club,p_season,p_replacement,gen_random_uuid(),'ADD',p_revision,v_reason);
   update public.season_entries set status='REPLACED',replacement_player_id=p_replacement where club_id=p_club and season_id=p_season and player_id=p_player returning * into e;
  end if;
 end if;
 if replacement_result is null then update public.club_seasons set revision=revision+1 where club_id=p_club and id=p_season returning * into s;
 else select * into s from public.club_seasons where club_id=p_club and id=p_season; end if;
 outcome:=jsonb_build_object('season_id',s.id,'player_id',e.player_id,'previous_status',previous_status,'status',e.status,'replacement_player_id',e.replacement_player_id,'revision',s.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text) to authenticated;
create function public.manage_club_season_absence(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_action text,p_replacement uuid default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_season_absence(p_club,p_season,p_player,p_request,p_revision,p_action,p_replacement,p_reason); $$;
revoke all on function public.manage_club_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text) from public,anon,authenticated;
grant execute on function public.manage_club_season_absence(uuid,uuid,uuid,uuid,bigint,text,uuid,text) to authenticated;
