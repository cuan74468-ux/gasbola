-- Roster writes serialize at club level (exclusive row lock before membership/agenda/player).
-- Existing RSVP/guest/agenda transactions take club FOR SHARE first; future membership and season writers must follow this contract.
alter table public.clubs add column roster_capacity integer not null default 100 check(roster_capacity between 1 and 100);
create unique index club_players_active_jersey_unique on public.club_players(club_id,jersey_number) where status='APPROVED' and jersey_number is not null;
create function gasbola_private.manage_manual_roster(p_club uuid,p_player uuid,p_request uuid,p_action text,p_expected_revision bigint,p_name text,p_position text,p_jersey integer,p_agenda uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cl public.clubs%rowtype; m public.club_memberships%rowtype; pl public.club_players%rowtype; ag public.club_agendas%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; rsvp jsonb; v_name text:=btrim(p_name); reason text:=coalesce(btrim(p_reason),''); v_number integer; affected integer:=0; old_status text; old_name text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_player is null or p_request is null or p_action is null or p_action not in ('ADD','RENAME','IDENTITY','RETIRE','REACTIVATE') or p_expected_revision is null or p_expected_revision< -1 or char_length(reason)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='ADD' then
  if p_expected_revision<>-1 or v_name is null or char_length(v_name) not between 1 and 60 or p_position is null or p_position not in ('GK','DF','MF','FW') or p_jersey is not null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_action='RENAME' then
  if p_expected_revision<0 or v_name is null or char_length(v_name) not between 1 and 60 or p_position is not null or p_jersey is not null or p_agenda is not null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_action='IDENTITY' then
  if p_expected_revision<0 or p_name is not null or p_position is null or p_position not in ('GK','DF','MF','FW') or (p_jersey is not null and p_jersey not between 1 and 99) or p_agenda is not null then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 else
  if p_expected_revision<0 or p_name is not null or p_position is not null or p_jersey is not null or p_agenda is not null or char_length(reason)<3 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 -- Exclusive club lock serializes numbering, membership approval and cross-agenda retirement.
 select * into cl from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found or (p_action='ADD' and m.role not in ('OWNER','MATCH_ADMIN')) or (p_action<>'ADD' and m.role<>'OWNER') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into pl from public.club_players where club_id=p_club and id=p_player for update;
 if p_action<>'ADD' and (pl.id is null or pl.membership_id is not null) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','ROSTER_'||p_action,'club',p_club,'player',p_player,'revision',p_expected_revision,'name',v_name,'position',p_position,'jersey',p_jersey,'agenda',p_agenda,'reason',reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if coalesce(pl.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
 old_status:=pl.status; old_name:=pl.display_name;
 if p_action in ('ADD','REACTIVATE') and (select count(*) from public.club_players where club_id=p_club and status='APPROVED')>=cl.roster_capacity then raise exception 'CLUB_FULL' using errcode='55000'; end if;
 if p_action='ADD' then
  select coalesce(max(player_number),0)+1 into v_number from public.club_players where club_id=p_club;
  if v_number>10000 then raise exception 'ROSTER_NUMBER_EXHAUSTED' using errcode='55000'; end if;
  insert into public.club_players(id,club_id,display_name,position,player_number) values(p_player,p_club,v_name,p_position,v_number) on conflict(id) do nothing returning * into pl;
  if not found then raise exception 'STALE' using errcode='40001'; end if;
  if p_agenda is not null then
   -- Nested RSVP is in the same transaction; any rejection rolls back new player and receipts.
   rsvp:=gasbola_private.set_attendance(p_club,p_agenda,p_player,'PRESENT',-1,gen_random_uuid(),'ROSTER_ADD');
  end if;
 elsif p_action='RENAME' or p_action='IDENTITY' then
  if pl.status<>'APPROVED' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if p_action='RENAME' then update public.club_players set display_name=v_name,revision=revision+1 where id=p_player returning * into pl;
  else
   if p_jersey is not null and exists(select 1 from public.club_players where club_id=p_club and id<>p_player and status='APPROVED' and jersey_number=p_jersey) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   -- RSVP/season/competition position snapshots are not rewritten.
   update public.club_players set position=p_position,jersey_number=p_jersey,revision=revision+1 where id=p_player returning * into pl;
  end if;
 elsif p_action='REACTIVATE' then
  if pl.status<>'INACTIVE' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if pl.jersey_number is not null and exists(select 1 from public.club_players where club_id=p_club and id<>p_player and status='APPROVED' and jersey_number=pl.jersey_number) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
  update public.club_players set status='APPROVED',revision=revision+1 where id=p_player returning * into pl;
 else
  if pl.status<>'APPROVED' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if exists(select 1 from public.competition_participants cp join public.fixture_participants fp on (fp.club_id,fp.competition_id,fp.participant_id)=(cp.club_id,cp.competition_id,cp.id) join public.match_fixtures f on (f.club_id,f.id)=(fp.club_id,fp.fixture_id) where cp.club_id=p_club and cp.player_id=p_player and f.status<>'FINISHED' and f.status<>'CANCELLED') then raise exception 'MEMBER_IN_MATCH' using errcode='55000'; end if;
  if exists(select 1 from public.agenda_attendance a join public.club_agendas d on (d.club_id,d.id)=(a.club_id,a.agenda_id) where a.club_id=p_club and a.player_id=p_player and a.status in ('PRESENT','WAITING') and d.status='CLOSED' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.agenda_id=d.id) and not exists(select 1 from public.external_match_results e where e.club_id=p_club and e.agenda_id=d.id)) then raise exception 'RSVP_LOCKED' using errcode='55000'; end if;
  update public.club_players set status='INACTIVE',revision=revision+1 where id=p_player returning * into pl;
  for ag in select d.* from public.club_agendas d join public.agenda_attendance a on (a.club_id,a.agenda_id)=(d.club_id,d.id) where d.club_id=p_club and a.player_id=p_player and a.status in ('PRESENT','WAITING') and d.status='OPEN' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.agenda_id=d.id) and not exists(select 1 from public.external_match_results e where e.club_id=p_club and e.agenda_id=d.id) and not exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.starts_at=d.starts_at) order by d.id for update of d loop
   insert into gasbola_private.attendance_history(club_id,agenda_id,player_id,actor_id,request_id,previous_status,new_status,reason)
   select club_id,agenda_id,player_id,actor,p_request,status,'ABSENT','ROSTER_RETIRED' from public.agenda_attendance where club_id=p_club and agenda_id=ag.id and player_id=p_player;
   update public.agenda_attendance set status='ABSENT',wait_order=null,revision=revision+1 where club_id=p_club and agenda_id=ag.id and player_id=p_player;
   if ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,ag.id,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
   update public.club_agendas set revision=revision+1 where club_id=p_club and id=ag.id;
   affected:=affected+1;
  end loop;
  update public.season_entries e set status='WITHDRAWN' from public.club_seasons s where (s.club_id,s.id)=(e.club_id,e.season_id) and e.club_id=p_club and e.player_id=p_player and e.status='ACTIVE' and s.archived_at is null and s.cancelled_at is null and s.ends_on>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.season_id=s.id);
  update public.club_seasons s set revision=revision+1 where s.club_id=p_club and s.archived_at is null and s.cancelled_at is null and s.ends_on>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.season_id=s.id) and exists(select 1 from public.season_entries e where (e.club_id,e.season_id)=(s.club_id,s.id) and e.player_id=p_player and e.status='WITHDRAWN');
 end if;
 outcome:=jsonb_build_object('player_id',pl.id,'player_number',pl.player_number,'display_name',pl.display_name,'status',pl.status,'revision',pl.revision,'previous_status',old_status,'previous_name',old_name,'attendance',rsvp,'affected_agendas',affected);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text) to authenticated;
create function public.manage_club_manual_roster(p_club uuid,p_player uuid,p_request uuid,p_action text,p_expected_revision bigint,p_name text default null,p_position text default null,p_jersey integer default null,p_agenda uuid default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.manage_manual_roster(p_club,p_player,p_request,p_action,p_expected_revision,p_name,p_position,p_jersey,p_agenda,p_reason);
$$;
revoke all on function public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text) from public,anon,authenticated;
grant execute on function public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text) to authenticated;
comment on function public.manage_club_manual_roster(uuid,uuid,uuid,text,bigint,text,text,integer,uuid,text) is 'Manual player CRUD without physical deletion; add optionally atomic RSVP. Club row exclusive lock required for future membership/competition/season writers. Member-linked identity and approval separate future RPC.';
