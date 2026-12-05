-- Core agenda create/edit; explicit full core configuration, not yet the competition-plan editor.
alter table public.club_agendas
 add column player_fee_idr integer not null default 0 check(player_fee_idr between 0 and 10000000),
 add column goalkeeper_fee_idr integer not null default 0 check(goalkeeper_fee_idr between 0 and 10000000),
 add column external_players_per_team integer check(external_players_per_team between 5 and 11);
create function gasbola_private.save_agenda(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_kind text,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_opponent text,p_external_players integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; ag public.club_agendas%rowtype;
 prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb;
 occupied integer; keepers integer; venue text:=btrim(p_venue); opponent text:=nullif(btrim(p_opponent),''); creating boolean:=p_expected_revision=-1;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_expected_revision is null or p_expected_revision< -1 or
 p_kind is null or p_kind not in ('INTERNAL_MATCH','EXTERNAL_MATCH','TRAINING','MEETING','OTHER') or
 p_starts_at is null or not isfinite(p_starts_at) or venue is null or char_length(venue) not between 1 and 160 or
 p_capacity is null or p_capacity not between 2 and 100 or (p_goalkeeper_capacity is not null and p_goalkeeper_capacity not between 0 and p_capacity) or
 p_waitlist_enabled is null or p_player_fee is null or p_player_fee not between 0 and 10000000 or
 p_goalkeeper_fee is null or p_goalkeeper_fee not between 0 and 10000000 or
 (p_kind='EXTERNAL_MATCH' and (opponent is null or char_length(opponent) not between 2 and 80 or p_external_players is null or p_external_players not between 5 and 11)) or
 (p_kind<>'EXTERNAL_MATCH' and (opponent is not null or p_external_players is not null)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' for share;
 if not found or m.role not in ('OWNER','MATCH_ADMIN') then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into ag from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found and not creating then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','SAVE_AGENDA','club',p_club,'agenda',p_agenda,'revision',p_expected_revision,'kind',p_kind,'starts_at',p_starts_at,'venue',venue,'capacity',p_capacity,'gk',p_goalkeeper_capacity,'waitlist',p_waitlist_enabled,'player_fee',p_player_fee,'goalkeeper_fee',p_goalkeeper_fee,'opponent',opponent,'external_players',p_external_players);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if (p_starts_at at time zone 'Asia/Jakarta')::date < (statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if creating then
  if ag.id is not null then raise exception 'STALE' using errcode='40001'; end if;
  insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,goalkeeper_capacity,waitlist_enabled,player_fee_idr,goalkeeper_fee_idr,opponent_name,external_players_per_team)
  values(p_agenda,p_club,p_kind,p_starts_at,venue,p_capacity,p_goalkeeper_capacity,p_waitlist_enabled,p_player_fee,p_goalkeeper_fee,opponent,p_external_players) on conflict(id) do nothing returning * into ag;
  if not found then raise exception 'STALE' using errcode='40001'; end if;
 else
  if ag.revision<>p_expected_revision then raise exception 'STALE' using errcode='40001'; end if;
  if ag.status<>'OPEN' or ag.archived_at is not null or ag.kind<>p_kind or (ag.starts_at at time zone 'Asia/Jakarta')::date < (statement_timestamp() at time zone 'Asia/Jakarta')::date then raise exception 'INVALID_STATE' using errcode='55000'; end if;
  if exists(select 1 from public.club_competitions where club_id=p_club and agenda_id=p_agenda)
  or exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda)
  or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=ag.starts_at) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
  select count(*),count(*) filter(where pos='GK') into occupied,keepers from (
   select coalesce(a.position,pl.position) as pos from public.agenda_attendance a join public.club_players pl on (pl.club_id,pl.id)=(a.club_id,a.player_id) where a.club_id=p_club and a.agenda_id=p_agenda and a.status='PRESENT'
   union all select g.position from public.agenda_guests g where g.club_id=p_club and g.agenda_id=p_agenda and g.status='APPROVED'
  ) slots;
  if occupied>p_capacity or ag.guest_capacity>p_capacity or (p_goalkeeper_capacity is not null and (keepers>p_goalkeeper_capacity or occupied-keepers>p_capacity-p_goalkeeper_capacity)) then raise exception 'RSVP_FULL' using errcode='55000'; end if;
  if not p_waitlist_enabled and exists(select 1 from public.agenda_attendance where club_id=p_club and agenda_id=p_agenda and status='WAITING') then raise exception 'WAITLIST_NOT_EMPTY' using errcode='55000'; end if;
  update public.club_agendas set starts_at=p_starts_at,venue=save_agenda.venue,capacity=p_capacity,goalkeeper_capacity=p_goalkeeper_capacity,waitlist_enabled=p_waitlist_enabled,player_fee_idr=p_player_fee,goalkeeper_fee_idr=p_goalkeeper_fee,opponent_name=opponent,external_players_per_team=p_external_players,revision=revision+1
  where club_id=p_club and id=p_agenda returning * into ag;
  if p_waitlist_enabled then perform gasbola_private.attendance_promote(p_club,p_agenda,p_capacity,p_goalkeeper_capacity,actor,p_request); end if;
 end if;
 outcome:=jsonb_build_object('agenda_id',p_agenda,'status',ag.status,'revision',ag.revision,'capacity',ag.capacity);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.save_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer) from public,anon,authenticated;
grant execute on function gasbola_private.save_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer) to authenticated;
create function public.save_club_agenda(p_club uuid,p_agenda uuid,p_expected_revision bigint,p_request uuid,p_kind text,p_starts_at timestamptz,p_venue text,p_capacity integer,p_goalkeeper_capacity integer,p_waitlist_enabled boolean,p_player_fee integer,p_goalkeeper_fee integer,p_opponent text default null,p_external_players integer default null)
returns jsonb language sql security invoker set search_path='' as $$
 select gasbola_private.save_agenda(p_club,p_agenda,p_expected_revision,p_request,p_kind,p_starts_at,p_venue,p_capacity,p_goalkeeper_capacity,p_waitlist_enabled,p_player_fee,p_goalkeeper_fee,p_opponent,p_external_players);
$$;
revoke all on function public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer) from public,anon,authenticated;
grant execute on function public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer) to authenticated;
comment on function public.save_club_agenda(uuid,uuid,bigint,uuid,text,timestamptz,text,integer,integer,boolean,integer,integer,text,integer) is 'Core candidate: explicit configuration, revision -1 creates with client-generated UUID; edit preserves kind, validates combined roster/guest capacity and promotes waitlist. Fees are configuration only, not invoices. Plan/preparation, pending owner setup and guest lifecycle still pending.';
