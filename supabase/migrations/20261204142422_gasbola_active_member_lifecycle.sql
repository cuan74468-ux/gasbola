-- Shared retirement implementation; caller must hold exclusive club row lock and authorize operation.
create function gasbola_private.retire_player_participation(p_club uuid,p_player uuid,actor uuid,p_request uuid)
returns integer language plpgsql security invoker set search_path='' as $$
declare ag public.club_agendas%rowtype; affected integer:=0;
begin
  if exists(select 1 from public.competition_participants cp join public.fixture_participants fp on (fp.club_id,fp.competition_id,fp.participant_id)=(cp.club_id,cp.competition_id,cp.id) join public.match_fixtures f on (f.club_id,f.id)=(fp.club_id,fp.fixture_id) where cp.club_id=p_club and cp.player_id=p_player and f.status<>'FINISHED' and f.status<>'CANCELLED') then raise exception 'MEMBER_IN_MATCH' using errcode='55000'; end if;
  if exists(select 1 from public.agenda_attendance a join public.club_agendas d on (d.club_id,d.id)=(a.club_id,a.agenda_id) where a.club_id=p_club and a.player_id=p_player and a.status in ('PRESENT','WAITING') and d.status='CLOSED' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.agenda_id=d.id) and not exists(select 1 from public.external_match_results e where e.club_id=p_club and e.agenda_id=d.id)) then raise exception 'RSVP_LOCKED' using errcode='55000'; end if;
  update public.club_players set status='INACTIVE',revision=revision+1 where id=p_player;
  for ag in select d.* from public.club_agendas d join public.agenda_attendance a on (a.club_id,a.agenda_id)=(d.club_id,d.id) where d.club_id=p_club and a.player_id=p_player and a.status in ('PRESENT','WAITING') and d.status='OPEN' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.agenda_id=d.id) and not exists(select 1 from public.external_match_results e where e.club_id=p_club and e.agenda_id=d.id) and not exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.starts_at=d.starts_at) order by d.id for update of d loop
   insert into gasbola_private.attendance_history(club_id,agenda_id,player_id,actor_id,request_id,previous_status,new_status,reason)
   select club_id,agenda_id,player_id,actor,p_request,status,'ABSENT','ROSTER_RETIRED' from public.agenda_attendance where club_id=p_club and agenda_id=ag.id and player_id=p_player;
   update public.agenda_attendance set status='ABSENT',wait_order=null,revision=revision+1 where club_id=p_club and agenda_id=ag.id and player_id=p_player;
   if ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,ag.id,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
   update public.club_agendas set revision=revision+1 where club_id=p_club and id=ag.id;
   affected:=affected+1;
  end loop;
  with changed as (
   update public.season_entries e set status='WITHDRAWN' from public.club_seasons s where (s.club_id,s.id)=(e.club_id,e.season_id) and e.club_id=p_club and e.player_id=p_player and e.status='ACTIVE' and s.archived_at is null and s.cancelled_at is null and s.ends_on>=(statement_timestamp() at time zone 'Asia/Jakarta')::date and not exists(select 1 from public.club_competitions z where z.club_id=p_club and z.season_id=s.id)
   returning e.season_id
  ) update public.club_seasons s set revision=revision+1 where s.club_id=p_club and s.id in (select season_id from changed);
 return affected;
end $$;
revoke all on function gasbola_private.retire_player_participation(uuid,uuid,uuid,uuid) from public,anon,authenticated;

create or replace function gasbola_private.manage_manual_roster(p_club uuid,p_player uuid,p_request uuid,p_action text,p_expected_revision bigint,p_name text,p_position text,p_jersey integer,p_agenda uuid,p_reason text)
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
  affected:=gasbola_private.retire_player_participation(p_club,p_player,actor,p_request);
  select * into pl from public.club_players where club_id=p_club and id=p_player;
 end if;
 outcome:=jsonb_build_object('player_id',pl.id,'player_number',pl.player_number,'display_name',pl.display_name,'status',pl.status,'revision',pl.revision,'previous_status',old_status,'previous_name',old_name,'attendance',rsvp,'affected_agendas',affected);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
create or replace function gasbola_private.manage_membership(p_club uuid,p_request uuid,p_action text,p_expected_revision bigint,p_member uuid,p_position text,p_jersey integer,p_mode text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); cl public.clubs%rowtype; mine public.club_memberships%rowtype; target public.club_memberships%rowtype; pl public.club_players%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; v_name text; v_reason text:=coalesce(btrim(p_reason),''); v_number integer; v_previous text; v_previous_role text; affected integer:=0;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_request is null or p_action is null or p_action not in ('CONFIGURE','JOIN','APPROVE','REJECT','WITHDRAW','IDENTITY','RETIRE','REACTIVATE') or p_expected_revision is null or p_expected_revision< -1 or char_length(v_reason)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if p_action='CONFIGURE' then
  if p_expected_revision<0 or p_member is not null or p_position is not null or p_jersey is not null or p_mode is null or p_mode not in ('OPEN','CLOSED') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_action in ('JOIN','IDENTITY') then
  if p_mode is not null or p_position is null or p_position not in ('GK','DF','MF','FW') or (p_jersey is not null and p_jersey not between 1 and 99) or (p_action='JOIN' and p_member is not null) or (p_action='IDENTITY' and (p_member is null or p_expected_revision<0)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 else
  if p_expected_revision<0 or p_member is null or p_position is not null or p_jersey is not null or p_mode is not null or (p_action in ('WITHDRAW','RETIRE','REACTIVATE') and char_length(v_reason)<3) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 end if;
 select * into cl from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into mine from public.club_memberships where club_id=p_club and user_id=actor for update;
 if p_action='CONFIGURE' then
  if mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 elsif p_action='JOIN' then
  target:=mine;
 else
  select * into target from public.club_memberships where club_id=p_club and id=p_member for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if p_action in ('APPROVE','REJECT') then
   if mine.id is null or mine.status<>'APPROVED' or mine.role not in ('OWNER','MATCH_ADMIN') or target.user_id=actor or target.role<>'MEMBER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif p_action in ('RETIRE','REACTIVATE') then
   if mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER' or target.role='OWNER' or target.user_id=actor then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif p_action='WITHDRAW' then
   if target.user_id<>actor or target.role<>'MEMBER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  elsif target.user_id<>actor and (mine.id is null or mine.status<>'APPROVED' or mine.role<>'OWNER') then raise exception 'FORBIDDEN' using errcode='42501';
  end if;
 end if;
 payload:=jsonb_build_object('action','MEMBERSHIP_'||p_action,'club',p_club,'member',p_member,'revision',p_expected_revision,'position',p_position,'jersey',p_jersey,'mode',p_mode,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if p_action='CONFIGURE' then
  if cl.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  update public.clubs set admission_mode=p_mode,revision=revision+1 where id=p_club returning * into cl;
  outcome:=jsonb_build_object('club_id',cl.id,'admission_mode',cl.admission_mode,'revision',cl.revision);
 else
  if coalesce(target.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  v_previous:=target.status; v_previous_role:=target.role;
  if target.id is not null then select * into pl from public.club_players where club_id=p_club and membership_id=target.id for update; end if;
  if p_action in ('JOIN','APPROVE','REACTIVATE') then
   if p_action='JOIN' and (cl.admission_mode<>'OPEN' or (target.id is not null and (target.status<>'REJECTED' or target.role<>'MEMBER'))) then raise exception 'JOIN_CLOSED_OR_EXISTS' using errcode='55000'; end if;
   if p_action='APPROVE' and target.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if exists(select 1 from public.agenda_guests g join public.club_agendas d on (d.club_id,d.id)=(g.club_id,g.agenda_id) where g.club_id=p_club and g.user_id=case when p_action='JOIN' then actor else target.user_id end and g.status in ('PENDING','APPROVED') and d.status<>'CANCELLED' and d.archived_at is null and (d.starts_at at time zone 'Asia/Jakarta')::date>=(statement_timestamp() at time zone 'Asia/Jakarta')::date) then raise exception 'GUEST_ACTIVE' using errcode='55000'; end if;
   if (select count(*) from public.club_players where club_id=p_club and status='APPROVED')>=cl.roster_capacity then raise exception 'CLUB_FULL' using errcode='55000'; end if;
  end if;
  if p_action='JOIN' then
   select btrim(display_name) into v_name from public.profiles where user_id=actor;
   if v_name is null or char_length(v_name) not between 2 and 80 then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
   if p_jersey is not null and exists(select 1 from public.club_players where club_id=p_club and status='APPROVED' and jersey_number=p_jersey) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   if target.id is null then insert into public.club_memberships(club_id,user_id,role,status) values(p_club,actor,'MEMBER','PENDING') returning * into target;
   else update public.club_memberships set status='PENDING',revision=revision+1 where id=target.id returning * into target; end if;
   if pl.id is null then
    select coalesce(max(player_number),0)+1 into v_number from public.club_players where club_id=p_club;
    if v_number>10000 then raise exception 'ROSTER_NUMBER_EXHAUSTED' using errcode='55000'; end if;
    insert into public.club_players(club_id,membership_id,display_name,position,jersey_number,player_number,status) values(p_club,target.id,v_name,p_position,p_jersey,v_number,'PENDING') returning * into pl;
   else update public.club_players set display_name=v_name,position=p_position,jersey_number=p_jersey,status='PENDING',revision=revision+1 where id=pl.id returning * into pl; end if;
  elsif p_action in ('RETIRE','REACTIVATE') then
   if pl.id is null or pl.status<>target.status or (p_action='RETIRE' and target.status<>'APPROVED') or (p_action='REACTIVATE' and target.status<>'INACTIVE') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_action='RETIRE' then
    affected:=gasbola_private.retire_player_participation(p_club,pl.id,actor,p_request);
    select * into pl from public.club_players where club_id=p_club and id=pl.id;
    update public.club_memberships set status='INACTIVE',role='MEMBER',revision=revision+1 where id=target.id returning * into target;
   else
    if pl.jersey_number is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=pl.jersey_number) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
    update public.club_players set status='APPROVED',revision=revision+1 where id=pl.id returning * into pl;
    update public.club_memberships set status='APPROVED',role='MEMBER',revision=revision+1 where id=target.id returning * into target;
   end if;
  elsif p_action='IDENTITY' then
   if target.status not in ('PENDING','APPROVED') or pl.id is null or pl.status<>target.status then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_jersey is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=p_jersey) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   update public.club_players set position=p_position,jersey_number=p_jersey,revision=revision+1 where id=pl.id returning * into pl;
   update public.club_memberships set revision=revision+1 where id=target.id returning * into target;
  else
   if target.status<>'PENDING' or pl.id is null or pl.status<>'PENDING' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if p_action='APPROVE' and pl.jersey_number is not null and exists(select 1 from public.club_players where club_id=p_club and id<>pl.id and status='APPROVED' and jersey_number=pl.jersey_number) then raise exception 'JERSEY_TAKEN' using errcode='55000'; end if;
   update public.club_memberships set status=case when p_action='APPROVE' then 'APPROVED' else 'REJECTED' end,revision=revision+1 where id=target.id returning * into target;
   update public.club_players set status=target.status,revision=revision+1 where id=pl.id returning * into pl;
  end if;
  outcome:=jsonb_build_object('member_id',target.id,'player_id',pl.id,'player_number',pl.player_number,'status',target.status,'previous_status',v_previous,'revision',target.revision,'player_revision',pl.revision,'position',pl.position,'jersey_number',pl.jersey_number,'role',target.role,'previous_role',v_previous_role,'affected_agendas',affected);
 end if;
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
comment on function public.manage_club_membership(uuid,uuid,text,bigint,uuid,text,integer,text,text) is 'Admission, review, linked identity and owner-only retirement/reactivation. Retired members lose elevated roles and keep player/history; reactivation restores MEMBER only. Exclusive club lock; no invite mode yet.';
