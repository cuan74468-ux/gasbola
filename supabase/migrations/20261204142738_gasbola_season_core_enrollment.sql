-- Season foundation: serialized against roster/membership changes at club level.
alter table public.club_seasons
 add column registration_starts_on date,
 add column registration_ends_on date,
 add column goalkeeper_capacity integer,
 add constraint season_registration_window check((registration_starts_on is null and registration_ends_on is null) or (registration_starts_on is not null and registration_ends_on is not null and registration_starts_on<=registration_ends_on and registration_ends_on<=ends_on)),
 add constraint season_goalkeeper_capacity check(goalkeeper_capacity is null or goalkeeper_capacity between 0 and capacity-1);
create unique index one_open_season_per_club on public.club_seasons(club_id) where registration_open;
create unique index season_entry_order_unique on public.season_entries(club_id,season_id,entry_order);

create function gasbola_private.save_season(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_name text,p_start date,p_end date,p_capacity integer,p_open boolean,p_reg_start date,p_reg_end date,p_gk integer,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; v_name text:=btrim(p_name); v_reason text:=coalesce(btrim(p_reason),''); used integer; keepers integer;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_request is null or p_revision is null or p_revision< -1 or v_name is null or char_length(v_name) not between 1 and 100 or p_start is null or p_end is null or not isfinite(p_start) or not isfinite(p_end) or p_start>p_end or p_end<today or p_capacity is null or p_capacity not between 2 and 100 or p_open is null or (p_gk is not null and p_gk not between 0 and p_capacity-1) or ((p_reg_start is null)<>(p_reg_end is null)) or (p_reg_start is not null and (not isfinite(p_reg_start) or not isfinite(p_reg_end) or p_reg_start>p_reg_end or p_reg_end>p_end)) or (p_open and coalesce(p_reg_end,p_end)<today) or char_length(v_reason)>180 or (p_revision>=0 and char_length(v_reason)<3) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
 payload:=jsonb_build_object('action','SEASON_SAVE','club',p_club,'season',p_season,'revision',p_revision,'name',v_name,'start',p_start,'end',p_end,'capacity',p_capacity,'open',p_open,'registration_start',p_reg_start,'registration_end',p_reg_end,'gk',p_gk,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if coalesce(s.revision,-1)<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if p_open and exists(select 1 from public.club_seasons where club_id=p_club and id<>p_season and registration_open) then raise exception 'OTHER_SEASON_OPEN' using errcode='55000'; end if;
 if p_revision=-1 then
  insert into public.club_seasons(id,club_id,name,starts_on,ends_on,capacity,registration_open,registration_starts_on,registration_ends_on,goalkeeper_capacity) values(p_season,p_club,v_name,p_start,p_end,p_capacity,p_open,p_reg_start,p_reg_end,p_gk) on conflict(id) do nothing returning * into s;
  if not found then raise exception 'STALE' using errcode='40001'; end if;
 else
  if s.archived_at is not null or s.cancelled_at is not null or s.ends_on<today then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if exists(select 1 from public.club_competitions where club_id=p_club and season_id=p_season) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
  if (s.registration_starts_on is distinct from p_reg_start or s.registration_ends_on is distinct from p_reg_end or s.goalkeeper_capacity is distinct from p_gk) and exists(select 1 from public.season_entries where club_id=p_club and season_id=p_season) then raise exception 'ADMISSION_LOCKED' using errcode='55000'; end if;
  select count(*),count(*) filter(where position='GK') into used,keepers from public.season_entries where club_id=p_club and season_id=p_season and status='ACTIVE';
  if used>p_capacity or (p_gk is not null and (keepers>p_gk or used-keepers>p_capacity-p_gk)) then raise exception 'SEASON_FULL' using errcode='55000'; end if;
  update public.club_seasons set name=v_name,starts_on=p_start,ends_on=p_end,capacity=p_capacity,registration_open=p_open,registration_starts_on=p_reg_start,registration_ends_on=p_reg_end,goalkeeper_capacity=p_gk,revision=revision+1 where club_id=p_club and id=p_season returning * into s;
 end if;
 outcome:=jsonb_build_object('season_id',s.id,'revision',s.revision,'registration_open',s.registration_open,'capacity',s.capacity);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.save_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text) from public,anon,authenticated;
grant execute on function gasbola_private.save_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text) to authenticated;
create function public.save_club_season(p_club uuid,p_season uuid,p_request uuid,p_revision bigint,p_name text,p_start date,p_end date,p_capacity integer,p_open boolean,p_reg_start date default null,p_reg_end date default null,p_gk integer default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.save_season(p_club,p_season,p_request,p_revision,p_name,p_start,p_end,p_capacity,p_open,p_reg_start,p_reg_end,p_gk,p_reason); $$;
revoke all on function public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text) from public,anon,authenticated;
grant execute on function public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text) to authenticated;

create function gasbola_private.manage_season_entry(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_action text,p_revision bigint,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; s public.club_seasons%rowtype; pl public.club_players%rowtype; e public.season_entries%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; v_reason text:=coalesce(btrim(p_reason),''); used integer; keepers integer; seq integer;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_player is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('JOIN','ADD','LEAVE') or char_length(v_reason)>180 or (p_action='ADD' and char_length(v_reason)<3) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into pl from public.club_players where club_id=p_club and id=p_player and status='APPROVED' for share;
 if not found or (p_action='ADD' and m.role not in ('OWNER','MATCH_ADMIN')) or (p_action<>'ADD' and pl.membership_id is distinct from m.id) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SEASON_'||p_action,'club',p_club,'season',p_season,'player',p_player,'revision',p_revision,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if s.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if s.archived_at is not null or s.cancelled_at is not null or today>s.ends_on then raise exception 'SEASON_WINDOW' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and season_id=p_season) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 if p_action<>'ADD' and (not s.registration_open or today>coalesce(s.registration_ends_on,s.ends_on) or (p_action='JOIN' and s.registration_starts_on is not null and today<s.registration_starts_on)) then raise exception 'SEASON_WINDOW' using errcode='55000'; end if;
 select * into e from public.season_entries where club_id=p_club and season_id=p_season and player_id=p_player;
 if p_action='LEAVE' then
  if e.status is distinct from 'ACTIVE' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  update public.season_entries set status='WITHDRAWN' where club_id=p_club and season_id=p_season and player_id=p_player returning * into e;
 else
  if e.status is not null and e.status<>'WITHDRAWN' then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
  select count(*),count(*) filter(where position='GK') into used,keepers from public.season_entries where club_id=p_club and season_id=p_season and status='ACTIVE';
  if used>=s.capacity then raise exception 'SEASON_FULL' using errcode='55000'; end if;
  if s.goalkeeper_capacity is not null and ((pl.position='GK' and keepers>=s.goalkeeper_capacity) or (pl.position<>'GK' and used-keepers>=s.capacity-s.goalkeeper_capacity)) then raise exception 'SEASON_POSITION_FULL' using errcode='55000'; end if;
  select coalesce(max(entry_order),0)+1 into seq from public.season_entries where club_id=p_club and season_id=p_season;
  insert into public.season_entries(club_id,season_id,player_id,position,entry_order,status) values(p_club,p_season,p_player,pl.position,seq,'ACTIVE') on conflict(club_id,season_id,player_id) do update set status='ACTIVE',position=excluded.position,entry_order=excluded.entry_order returning * into e;
 end if;
 update public.club_seasons set revision=revision+1 where club_id=p_club and id=p_season returning * into s;
 outcome:=jsonb_build_object('season_id',s.id,'player_id',e.player_id,'status',e.status,'entry_order',e.entry_order,'revision',s.revision);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_season_entry(uuid,uuid,uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_season_entry(uuid,uuid,uuid,uuid,text,bigint,text) to authenticated;
create function public.manage_club_season_entry(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_action text,p_revision bigint,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_season_entry(p_club,p_season,p_player,p_request,p_action,p_revision,p_reason); $$;
revoke all on function public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text) to authenticated;
comment on function public.save_club_season(uuid,uuid,uuid,bigint,text,date,date,integer,boolean,date,date,integer,text) is 'Core create/edit with admission window and one open season per club. Plan, cancellation and archive separate future slice.';
comment on function public.manage_club_season_entry(uuid,uuid,uuid,uuid,text,bigint,text) is 'Self join/leave and authorized admin add, history retained as WITHDRAWN; club and season lock. Replacement/absence and manual add+season atomic wrapper pending.';
