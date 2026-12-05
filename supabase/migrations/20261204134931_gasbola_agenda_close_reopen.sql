-- Agenda close/reopen transaction. Existing receipt log is shared with queue promotion.
-- Lock order: approved club -> approved actor membership -> agenda row.
create function gasbola_private.set_agenda_state(p_club uuid,p_agenda uuid,p_action text,p_expected_revision bigint,p_request uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; ag public.club_agendas%rowtype;
 prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; next_status text;
 reason text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_action is null or p_action not in ('CLOSE','REOPEN') or p_expected_revision is null or p_expected_revision<0 or p_request is null or char_length(reason)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found or m.role not in ('OWNER','MATCH_ADMIN') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action',p_action,'club',p_club,'agenda',p_agenda,'revision',p_expected_revision,'reason',reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if ag.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
 if ag.archived_at is not null then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if p_action='CLOSE' then
  if ag.status<>'OPEN' then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  next_status:='CLOSED';
 else
  if ag.status<>'CLOSED' or (ag.starts_at at time zone 'Asia/Jakarta')::date < (statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) then raise exception 'RSVP_LOCKED' using errcode='55000'; end if;
  next_status:='OPEN';
 end if;
 update public.club_agendas set status=next_status,revision=revision+1 where club_id=p_club and id=p_agenda;
 if next_status='OPEN' and ag.waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,ag.capacity,ag.goalkeeper_capacity,actor,p_request); end if;
 outcome:=jsonb_build_object('agenda_id',p_agenda,'previous_status',ag.status,'status',next_status,'revision',ag.revision+1);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.set_agenda_state(uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function gasbola_private.set_agenda_state(uuid,uuid,text,bigint,uuid,text) to authenticated;
create function public.set_agenda_state(p_club uuid,p_agenda uuid,p_action text,p_expected_revision bigint,p_request uuid,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.set_agenda_state(p_club,p_agenda,p_action,p_expected_revision,p_request,p_reason);
$$;
revoke all on function public.set_agenda_state(uuid,uuid,text,bigint,uuid,text) from public,anon,authenticated;
grant execute on function public.set_agenda_state(uuid,uuid,text,bigint,uuid,text) to authenticated;
comment on function public.set_agenda_state(uuid,uuid,text,bigint,uuid,text) is 'Candidate day.close/day.reopen for approved clubs. Replay returns original receipt. Reopen reconciles waiting roster under same agenda lock. Not frontend connected.';
