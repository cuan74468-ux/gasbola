-- Guest offer and lifecycle, without payment or public anonymous writes.
alter table public.club_agendas
 add column guest_open boolean not null default false,
 add column guest_caption text not null default '' check(char_length(guest_caption)<=180),
 add column guest_cost_label text not null default 'Gratis' check(char_length(btrim(guest_cost_label)) between 1 and 100),
 add constraint guest_open_capacity check(not guest_open or guest_capacity>0);
alter table public.agenda_guests add column revision bigint not null default 0 check(revision>=0);
create function gasbola_private.manage_agenda_guest(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_expected_revision bigint,p_guest uuid,p_position text,p_open boolean,p_cap integer,p_caption text,p_cost text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); ag public.club_agendas%rowtype; g public.agenda_guests%rowtype; m public.club_memberships%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; v_name text; target uuid; approved_count integer; v_action text:=p_action; next_status text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_expected_revision is null or p_expected_revision< -1 or v_action is null or v_action not in ('CONFIGURE','APPLY','APPROVE','REJECT','WITHDRAW','REMOVE') then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if v_action='CONFIGURE' then
  if p_guest is not null or p_position is not null or p_open is null or (p_open and (p_cap is null or p_caption is null or char_length(btrim(p_caption))>180 or p_cost is null or char_length(btrim(p_cost)) not between 1 and 100)) or (not p_open and (p_cap is not null or p_caption is not null or p_cost is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 elsif p_open is not null or p_cap is not null or p_caption is not null or p_cost is not null or (v_action='APPLY' and (p_guest is not null or p_position is null or p_position not in ('GK','DF','MF','FW'))) or (v_action<>'APPLY' and (p_guest is null or p_position is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor for share;
 if v_action in ('CONFIGURE','APPROVE','REJECT','REMOVE') and (m.id is null or m.status<>'APPROVED' or m.role not in ('OWNER','MATCH_ADMIN')) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if v_action='APPLY' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and user_id=actor for update;
 elsif v_action<>'CONFIGURE' then
  select * into g from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and id=p_guest for update;
  if not found or (v_action='WITHDRAW' and g.user_id<>actor) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 end if;
 payload:=jsonb_build_object('action','GUEST_'||v_action,'club',p_club,'agenda',p_agenda,'revision',p_expected_revision,'guest',p_guest,'position',p_position,'open',p_open,'cap',p_cap,'caption',p_caption,'cost',p_cost);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if ag.status<>'OPEN' or ag.archived_at is not null or (ag.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=ag.starts_at) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 select count(*) into approved_count from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and status='APPROVED';
 if v_action='CONFIGURE' then
  if ag.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if p_open and (p_cap not between 1 and ag.capacity or p_cap<approved_count) then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  update public.club_agendas set guest_open=p_open,guest_capacity=case when p_open then p_cap else guest_capacity end,guest_caption=case when p_open then btrim(p_caption) else guest_caption end,guest_cost_label=case when p_open then btrim(p_cost) else guest_cost_label end,revision=revision+1 where club_id=p_club and id=p_agenda returning * into ag;
 else
  if coalesce(g.revision,-1)<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if v_action='APPLY' or v_action='APPROVE' then
   target:=case when v_action='APPLY' then actor else g.user_id end;
   if exists(select 1 from public.club_memberships where club_id=p_club and user_id=target and status not in ('REJECTED','INACTIVE')) then raise exception 'GUEST_MEMBER' using errcode='55000'; end if;
   if not ag.guest_open then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   if approved_count>=ag.guest_capacity or not gasbola_private.attendance_room(p_club,p_agenda,case when v_action='APPLY' then p_position else g.position end,ag.capacity,ag.goalkeeper_capacity) then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  end if;
  if v_action='APPLY' then
   if g.id is not null and g.status not in ('WITHDRAWN','REJECTED') then raise exception 'REQUEST_EXISTS' using errcode='55000'; end if;
   select btrim(display_name) into v_name from public.profiles where user_id=actor;
   if v_name is null or char_length(v_name) not between 2 and 80 then raise exception 'PROFILE_REQUIRED' using errcode='55000'; end if;
   if g.id is null then insert into public.agenda_guests(club_id,agenda_id,user_id,display_name,position,status) values(p_club,p_agenda,actor,v_name,p_position,'PENDING') returning * into g;
   else update public.agenda_guests set display_name=v_name,position=p_position,status='PENDING',revision=revision+1 where id=g.id returning * into g; end if;
  else
   if (v_action in ('APPROVE','REJECT') and g.status<>'PENDING') or (v_action='WITHDRAW' and g.status not in ('PENDING','APPROVED')) or (v_action='REMOVE' and g.status<>'APPROVED') then raise exception 'INVALID_STATE' using errcode='55000'; end if;
   next_status:=case v_action when 'APPROVE' then 'APPROVED' when 'REJECT' then 'REJECTED' when 'WITHDRAW' then 'WITHDRAWN' else 'CANCELLED' end;
   update public.agenda_guests set status=next_status,revision=revision+1 where id=g.id returning * into g;
   if v_action in ('WITHDRAW','REMOVE') and ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
  end if;
  update public.club_agendas set revision=revision+1 where club_id=p_club and id=p_agenda returning * into ag;
 end if;
 outcome:=jsonb_build_object('agenda_id',ag.id,'agenda_revision',ag.revision,'guest_id',g.id,'guest_revision',g.revision,'guest_status',g.status,'guest_open',ag.guest_open,'guest_capacity',ag.guest_capacity);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text) to authenticated;
create function public.manage_club_agenda_guest(p_club uuid,p_agenda uuid,p_request uuid,p_action text,p_expected_revision bigint,p_guest uuid default null,p_position text default null,p_open boolean default null,p_cap integer default null,p_caption text default null,p_cost text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.manage_agenda_guest(p_club,p_agenda,p_request,p_action,p_expected_revision,p_guest,p_position,p_open,p_cap,p_caption,p_cost);
$$;
revoke all on function public.manage_club_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text) from public,anon,authenticated;
grant execute on function public.manage_club_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text) to authenticated;
comment on function public.manage_club_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text) is 'CONFIGURE uses agenda revision; other actions use guest revision (-1 new application). PENDING does not reserve capacity. Guest cost is descriptive, not a payment. Membership mutation must later reconcile guest overlap under compatible locks.';
