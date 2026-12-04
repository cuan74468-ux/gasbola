-- Attendance transaction slice; all future guest/agenda/roster writes must use the same agenda locking contract.
alter table public.club_agendas add column wait_sequence bigint not null default 0 check(wait_sequence>=0);
create table gasbola_private.attendance_requests (
 actor_id uuid not null references auth.users(id),
 request_id uuid not null,
 club_id uuid not null references public.clubs(id),
 payload jsonb not null,
 result jsonb,
 created_at timestamptz not null default now(),
 primary key(actor_id,request_id)
);
create table gasbola_private.attendance_history (
 id bigint generated always as identity primary key,
 club_id uuid not null,
 agenda_id uuid not null,
 player_id uuid not null,
 actor_id uuid not null references auth.users(id),
 request_id uuid not null,
 previous_status text,
 new_status text not null check(new_status in ('PRESENT','ABSENT','WAITING')),
 reason text not null,
 created_at timestamptz not null default now(),
 foreign key(club_id,agenda_id,player_id) references public.agenda_attendance(club_id,agenda_id,player_id),
 foreign key(actor_id,request_id) references gasbola_private.attendance_requests(actor_id,request_id)
);
create index attendance_history_record_idx on gasbola_private.attendance_history(club_id,agenda_id,player_id);
create index attendance_history_request_idx on gasbola_private.attendance_history(actor_id,request_id);
create index attendance_requests_club_idx on gasbola_private.attendance_requests(club_id);
alter table gasbola_private.attendance_requests enable row level security;
alter table gasbola_private.attendance_history enable row level security;
revoke all on gasbola_private.attendance_requests,gasbola_private.attendance_history from public,anon,authenticated;
-- Invoker helper, called within the authorized private transaction after agenda row is locked.
create function gasbola_private.attendance_room(p_club uuid,p_agenda uuid,p_position text,p_capacity integer,p_gk integer)
returns boolean language sql stable security invoker set search_path='' as $$
 select count(*)<p_capacity and (p_gk is null or case when p_position='GK' then count(*) filter(where pos='GK')<p_gk else count(*) filter(where pos is distinct from 'GK')<p_capacity-p_gk end)
 from (
 select coalesce(a.position,p.position) as pos from public.agenda_attendance a join public.club_players p on (p.club_id,p.id)=(a.club_id,a.player_id)
 where a.club_id=p_club and a.agenda_id=p_agenda and a.status='PRESENT'
 union all select g.position from public.agenda_guests g where g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED'
 ) occupied;
$$;
revoke all on function gasbola_private.attendance_room(uuid,uuid,text,integer,integer) from public,anon,authenticated;
create function gasbola_private.attendance_promote(p_club uuid,p_agenda uuid,p_capacity integer,p_gk integer,p_actor uuid,p_request uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare w record; next_status text;
begin
 for w in select a.player_id,a.position,p.position as player_position,p.status as player_status
 from public.agenda_attendance a join public.club_players p on (p.club_id,p.id)=(a.club_id,a.player_id)
 where a.club_id=p_club and a.agenda_id=p_agenda and a.status='WAITING' order by a.wait_order
 loop
  if w.player_status<>'APPROVED' then next_status:='ABSENT';
  elsif gasbola_private.attendance_room(p_club,p_agenda,coalesce(w.position,w.player_position),p_capacity,p_gk) then next_status:='PRESENT';
  else continue; end if;
  update public.agenda_attendance set status=next_status,wait_order=null,revision=revision+1 where club_id=p_club and agenda_id=p_agenda and player_id=w.player_id;
  insert into gasbola_private.attendance_history(club_id,agenda_id,player_id,actor_id,request_id,previous_status,new_status,reason)
  values(p_club,p_agenda,w.player_id,p_actor,p_request,'WAITING',next_status,'QUEUE_RECONCILIATION');
 end loop;
end $$;
revoke all on function gasbola_private.attendance_promote(uuid,uuid,integer,integer,uuid,uuid) from public,anon,authenticated;
create function gasbola_private.set_attendance(p_club uuid,p_agenda uuid,p_player uuid,p_status text,p_expected_revision bigint,p_request uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); membership public.club_memberships%rowtype; ag public.club_agendas%rowtype; pl public.club_players%rowtype;
 oldrow public.agenda_attendance%rowtype; prior gasbola_private.attendance_requests%rowtype;
 payload jsonb; outcome jsonb; next_status text; seq bigint; reason text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_player is null or p_request is null or p_status is null or p_status not in ('PRESENT','ABSENT') or p_expected_revision is null or p_expected_revision< -1 or char_length(reason)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into membership from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into pl from public.club_players where club_id=p_club and id=p_player and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if pl.membership_id is distinct from membership.id then
  if membership.role not in ('OWNER','MATCH_ADMIN') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  if char_length(reason)<3 then raise exception 'REASON_REQUIRED' using errcode='22023'; end if;
 end if;
 payload:=jsonb_build_object('club',p_club,'agenda',p_agenda,'player',p_player,'status',p_status,'revision',p_expected_revision,'reason',reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if ag.status<>'OPEN' or ag.archived_at is not null or (ag.starts_at at time zone 'Asia/Jakarta')::date < (statement_timestamp() at time zone 'Asia/Jakarta')::date or
 exists(select 1 from public.club_competitions c where c.club_id=p_club and c.agenda_id=p_agenda) or exists(select 1 from public.external_match_results e where e.club_id=p_club and e.agenda_id=p_agenda) then raise exception 'RSVP_LOCKED' using errcode='55000'; end if;
 select * into oldrow from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda and player_id=p_player;
 if coalesce(oldrow.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
 if ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
 select * into oldrow from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda and player_id=p_player;
 next_status:=p_status; seq:=null;
 if p_status='PRESENT' and oldrow.status in ('PRESENT','WAITING') then
  next_status:=oldrow.status; seq:=oldrow.wait_order;
 elsif p_status='PRESENT' and not gasbola_private.attendance_room(p_club,p_agenda,pl.position,ag.capacity,ag.goalkeeper_capacity) then
  if not ag.waitlist_enabled then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  next_status:='WAITING';
  update public.club_agendas set wait_sequence=greatest(wait_sequence,coalesce((select max(wait_order) from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda),0))+1 where club_id=p_club and id=p_agenda returning wait_sequence into seq;
 end if;
 if oldrow.status is distinct from next_status then
  insert into public.agenda_attendance(club_id,agenda_id,player_id,status,position,wait_order,revision) values(p_club,p_agenda,p_player,next_status,pl.position,seq,0)
  on conflict(club_id,agenda_id,player_id) do update set status=excluded.status,position=excluded.position,wait_order=excluded.wait_order,revision=public.agenda_attendance.revision+1;
  insert into gasbola_private.attendance_history(club_id,agenda_id,player_id,actor_id,request_id,previous_status,new_status,reason)
  values(p_club,p_agenda,p_player,actor,p_request,oldrow.status,next_status,case when reason='' then 'SELF_RSVP' else reason end);
 end if;
 if ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
 select jsonb_build_object('player_id',player_id,'status',status,'revision',revision,'wait_order',wait_order) into outcome from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda and player_id=p_player;
 if exists(select 1 from gasbola_private.attendance_history where actor_id=actor and request_id=p_request) then update public.club_agendas set revision=revision+1 where club_id=p_club and id=p_agenda; end if;
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.set_attendance(uuid,uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant usage on schema gasbola_private to authenticated;
grant execute on function gasbola_private.set_attendance(uuid,uuid,uuid,text,bigint,uuid,text) to authenticated;
-- Private schema is not added to Data API exposed schemas. Public entry point has no elevated privileges itself.
create function public.set_agenda_attendance(p_club uuid,p_agenda uuid,p_player uuid,p_status text,p_expected_revision bigint,p_request uuid,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.set_attendance(p_club,p_agenda,p_player,p_status,p_expected_revision,p_request,p_reason);
$$;
revoke all on function public.set_agenda_attendance(uuid,uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.set_agenda_attendance(uuid,uuid,uuid,text,bigint,uuid,text) to authenticated;
comment on function public.set_agenda_attendance(uuid,uuid,uuid,text,bigint,uuid,text) is 'RSVP transaction candidate. Revision -1 means no existing attendance. Retry same request ID with same payload only; reconcile current state after replay. Not live frontend connected.';

