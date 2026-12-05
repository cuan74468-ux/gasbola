-- Tactical draft mutation; parent revision serializes draft and plan edits, and receipts retain cleared drafts.
create function gasbola_private.manage_formation_draft(p_club uuid,p_season uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_slot integer,p_action text,p_points jsonb,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s public.club_seasons%rowtype; a public.club_agendas%rowtype; f public.formation_drafts%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; previous jsonb; prep jsonb; pt jsonb; n integer; pp integer; parent_revision bigint; today date:=(statement_timestamp() at time zone 'Asia/Jakarta')::date; reason text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or (p_season is null)=(p_agenda is null) or p_request is null or p_revision is null or p_revision<0 or p_slot is null or p_slot not between 1 and 8 or p_action is null or p_action not in ('SAVE','CLEAR') or char_length(reason)>180 or (p_action='CLEAR' and (p_points is not null or char_length(reason)<3)) or (p_action='SAVE' and (p_points is null or octet_length(p_points::text)>2048)) then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_season is not null then
  select * into s from public.club_seasons where club_id=p_club and id=p_season for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  n:=s.plan_teams; prep:=s.team_preparation; parent_revision:=s.revision;
 else
  select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
  if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
  n:=a.plan_teams; prep:=a.team_preparation; parent_revision:=a.revision;
 end if;
 payload:=jsonb_build_object('action','FORMATION_'||p_action,'club',p_club,'season',p_season,'agenda',p_agenda,'revision',p_revision,'slot',p_slot,'points',p_points,'reason',reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if parent_revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if (p_season is not null and (s.archived_at is not null or s.cancelled_at is not null or s.ends_on<today)) or (p_agenda is not null and (a.kind<>'INTERNAL_MATCH' or a.status<>'OPEN' or a.archived_at is not null or (a.starts_at at time zone 'Asia/Jakarta')::date<today)) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 if exists(select 1 from public.club_competitions c where c.club_id=p_club and ((p_season is not null and c.season_id=p_season) or (p_agenda is not null and c.agenda_id=p_agenda))) or (p_agenda is not null and (exists(select 1 from public.external_match_results where club_id=p_club and agenda_id=p_agenda) or exists(select 1 from public.match_fixtures where club_id=p_club and starts_at=a.starts_at))) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 select * into f from public.formation_drafts where club_id=p_club and season_id is not distinct from p_season and agenda_id is not distinct from p_agenda and team_slot=p_slot for update;
 if f.id is not null then previous:=jsonb_build_object('id',f.id,'points',f.points,'revision',f.revision); end if;
 if p_action='SAVE' then
  if n is null or prep is null or p_slot>n then raise exception 'PLAN_REQUIRED' using errcode='55000'; end if;
  pp:=(prep->>'playersPerTeam')::integer;
  if jsonb_typeof(p_points) is distinct from 'array' then raise exception 'INVALID_POINTS' using errcode='22023'; end if;
  if pp is null or jsonb_array_length(p_points)<>pp then raise exception 'INVALID_POINTS' using errcode='22023'; end if;
  for pt in select value from jsonb_array_elements(p_points) loop
   if jsonb_typeof(pt) is distinct from 'object' then raise exception 'INVALID_POINTS' using errcode='22023'; end if;
   if not(pt ?& array['x','y']) or (pt-array['x','y'])<>'{}'::jsonb or jsonb_typeof(pt->'x') is distinct from 'number' or jsonb_typeof(pt->'y') is distinct from 'number' or (pt->>'x') !~ '^[0-9]{1,2}$' or (pt->>'y') !~ '^[0-9]{1,2}$' then raise exception 'INVALID_POINTS' using errcode='22023'; end if;
   if (pt->>'x')::integer not between 5 and 95 or (pt->>'y')::integer not between 5 and 95 then raise exception 'INVALID_POINTS' using errcode='22023'; end if;
  end loop;
  if f.id is null then insert into public.formation_drafts(club_id,season_id,agenda_id,team_slot,points) values(p_club,p_season,p_agenda,p_slot,p_points) returning * into f;
  else update public.formation_drafts set points=p_points,revision=revision+1 where id=f.id returning * into f; end if;
 else
  if f.id is null then raise exception 'DRAFT_NOT_FOUND' using errcode='55000'; end if;
  -- Explicitly remove disposable draft only; private receipt preserves prior contents.
  delete from public.formation_drafts where id=f.id;
 end if;
 if p_season is not null then update public.club_seasons set revision=revision+1 where club_id=p_club and id=p_season returning revision into parent_revision;
 else update public.club_agendas set revision=revision+1 where club_id=p_club and id=p_agenda returning revision into parent_revision; end if;
 outcome:=jsonb_build_object('season_id',p_season,'agenda_id',p_agenda,'team_slot',p_slot,'parent_revision',parent_revision,'draft_id',f.id,'draft_revision',f.revision,'cleared',p_action='CLEAR','previous',previous,'points',case when p_action='SAVE' then f.points else null end);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.manage_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function gasbola_private.manage_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text) to authenticated;
create function public.manage_club_formation_draft(p_club uuid,p_season uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_slot integer,p_action text,p_points jsonb default null,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.manage_formation_draft(p_club,p_season,p_agenda,p_request,p_revision,p_slot,p_action,p_points,p_reason); $$;
revoke all on function public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text) to authenticated;
comment on function public.manage_club_formation_draft(uuid,uuid,uuid,uuid,bigint,integer,text,jsonb,text) is 'Save/update/explicit clear anonymous tactical points for agenda or season. Parent revision prevents stale edits across clear/recreate. Clear retains prior draft in private receipt. No player assignment.';
