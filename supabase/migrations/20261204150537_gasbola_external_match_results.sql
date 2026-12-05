-- Official external match results; normalized participant facts preserve stable identities.
alter table public.external_match_results add column career_count_goals boolean not null default true,
 add column career_count_assists boolean not null default true,
 add column corrected_at timestamptz;
create table public.external_match_players(
 club_id uuid not null,agenda_id uuid not null,identity_id uuid not null,
 player_id uuid,guest_id uuid,display_name text not null,player_position text not null,
 goals integer not null check(goals between 0 and 99),
 assists integer not null check(assists between 0 and 99),
 saves integer not null check(saves between 0 and 999),
 own_goals integer not null check(own_goals between 0 and 99),
 motm boolean not null default false,clean_sheet boolean not null default false,
 primary key(club_id,agenda_id,identity_id),
 foreign key(club_id,agenda_id) references public.external_match_results(club_id,agenda_id),
 foreign key(club_id,player_id) references public.club_players(club_id,id),
 foreign key(club_id,guest_id) references public.agenda_guests(club_id,id),
 check((player_id is null)<>(guest_id is null)),
 check(identity_id=coalesce(player_id,guest_id)),
 check(player_position in ('GK','DF','MF','FW'))
);
create index external_match_players_player_idx on public.external_match_players(club_id,player_id);
create index external_match_players_guest_idx on public.external_match_players(club_id,guest_id);
create unique index external_match_single_motm on public.external_match_players(club_id,agenda_id) where motm;
create unique index external_match_single_clean_sheet on public.external_match_players(club_id,agenda_id) where clean_sheet;
alter table public.external_match_players enable row level security;
revoke all on public.external_match_players from public,anon,authenticated;
grant select on public.external_match_players to authenticated;
create policy external_match_players_member_read on public.external_match_players for select to authenticated using(exists(select 1 from public.clubs c where c.id=external_match_players.club_id and c.status='APPROVED'));
create function gasbola_private.record_external_match(p_club uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_for integer,p_against integer,p_players jsonb,p_motm uuid,p_clean_sheet uuid,p_goals boolean,p_assists boolean,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); m public.club_memberships%rowtype; a public.club_agendas%rowtype; old public.external_match_results%rowtype; prior gasbola_private.attendance_requests%rowtype;
 payload jsonb; outcome jsonb; previous jsonb; x jsonb; facts jsonb:='[]'; ids uuid[]:='{}'; v_id uuid; pl uuid; gs uuid; nm text; pos text; g integer; ast integer; sv integer; og integer; total_g integer:=0; total_a integer:=0; total_og integer:=0; reason_text text:=coalesce(btrim(p_reason),''); t timestamptz;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_agenda is null or p_request is null or p_revision is null or p_revision<0 or p_for is null or p_for not between 0 and 99 or p_against is null or p_against not between 0 and 99 or p_goals is null or p_assists is null or jsonb_typeof(p_players) is distinct from 'array' or octet_length(p_players::text)>32768 or char_length(reason_text)>180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if jsonb_array_length(p_players) not between 1 and 100 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into m from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into a from public.club_agendas where club_id=p_club and id=p_agenda for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into old from public.external_match_results where club_id=p_club and agenda_id=p_agenda for update;
 payload:=jsonb_build_object('action','EXTERNAL_RESULT','club',p_club,'agenda',p_agenda,'revision',p_revision,'score_for',p_for,'score_against',p_against,'players',p_players,'motm',p_motm,'clean_sheet',p_clean_sheet,'goals',p_goals,'assists',p_assists,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if old.agenda_id is not null and m.role<>'OWNER' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if old.agenda_id is not null and char_length(reason_text)<3 then raise exception 'REASON_REQUIRED' using errcode='22023'; end if;
 if a.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if a.kind<>'EXTERNAL_MATCH' or a.archived_at is not null or a.status not in ('OPEN','CLOSED') or (a.starts_at at time zone 'Asia/Jakarta')::date>(statement_timestamp() at time zone 'Asia/Jakarta')::date or exists(select 1 from public.club_competitions c where c.club_id=p_club and c.agenda_id=p_agenda) then raise exception 'INVALID_STATE' using errcode='55000'; end if;
 for x in select value from jsonb_array_elements(p_players) loop
  if jsonb_typeof(x) is distinct from 'object' then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  if not(x ?& array['id','goals','assists','saves','own_goals']) or (x-array['id','goals','assists','saves','own_goals'])<>'{}'::jsonb or jsonb_typeof(x->'id') is distinct from 'string' or exists(select 1 from unnest(array['goals','assists','saves','own_goals']) k where jsonb_typeof(x->k) is distinct from 'number' or (x->>k)!~'^[0-9]{1,3}$') then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  begin v_id:=(x->>'id')::uuid; exception when invalid_text_representation then raise exception 'INVALID_PLAYER' using errcode='22023'; end;
  if v_id=any(ids) then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  g:=(x->>'goals')::integer; ast:=(x->>'assists')::integer; sv:=(x->>'saves')::integer; og:=(x->>'own_goals')::integer;
  if g>99 or ast>99 or sv>999 or og>99 then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  pl:=null; gs:=null; nm:=null; pos:=null;
  -- Prefer prior official identity snapshot on correction; otherwise validate actual attendance.
  select ep.player_id,ep.guest_id,ep.display_name,ep.player_position into pl,gs,nm,pos from public.external_match_players ep where ep.club_id=p_club and ep.agenda_id=p_agenda and ep.identity_id=v_id;
  if not found then
   select cp.id,null::uuid,cp.display_name,coalesce(r.position,cp.position) into pl,gs,nm,pos from public.agenda_attendance r join public.club_players cp on(cp.club_id,cp.id)=(r.club_id,r.player_id) where r.club_id=p_club and r.agenda_id=p_agenda and r.player_id=v_id and r.status='PRESENT' and cp.status='APPROVED';
   if not found then select null::uuid,ag.id,ag.display_name,ag.position into pl,gs,nm,pos from public.agenda_guests ag where ag.club_id=p_club and ag.agenda_id=p_agenda and ag.id=v_id and ag.status='APPROVED'; end if;
  end if;
  if nm is null then raise exception 'INVALID_PLAYER' using errcode='22023'; end if;
  if p_clean_sheet=v_id and (p_against<>0 or pos<>'GK') then raise exception 'INVALID_CLEAN_SHEET' using errcode='22023'; end if;
  ids:=array_append(ids,v_id); total_g:=total_g+g; total_a:=total_a+ast; total_og:=total_og+og;
  facts:=facts||jsonb_build_array(jsonb_build_object('identity_id',v_id,'player_id',pl,'guest_id',gs,'display_name',nm,'player_position',pos,'goals',g,'assists',ast,'saves',sv,'own_goals',og,'motm',coalesce(p_motm=v_id,false),'clean_sheet',coalesce(p_clean_sheet=v_id,false)));
 end loop;
 if total_g>p_for or total_og>p_against or total_a>total_g or exists(select 1 from jsonb_array_elements(facts) v where (v->>'assists')::integer>total_g-(v->>'goals')::integer) or (p_motm is not null and not(p_motm=any(ids))) or (p_clean_sheet is not null and not(p_clean_sheet=any(ids))) then raise exception 'INVALID_TOTALS' using errcode='22023'; end if;
 if old.agenda_id is not null then
  select jsonb_build_object('result',to_jsonb(old),'players',coalesce(jsonb_agg(to_jsonb(ep) order by ep.identity_id),'[]'::jsonb)) into previous from public.external_match_players ep where ep.club_id=p_club and ep.agenda_id=p_agenda;
 end if;
 t:=clock_timestamp();
 insert into public.external_match_results(club_id,agenda_id,score_for,score_against,career_count_goals,career_count_assists) values(p_club,p_agenda,p_for,p_against,p_goals,p_assists)
 on conflict(club_id,agenda_id) do update set score_for=excluded.score_for,score_against=excluded.score_against,career_count_goals=excluded.career_count_goals,career_count_assists=excluded.career_count_assists,corrected_at=t,revision=external_match_results.revision+1;
 delete from public.external_match_players where club_id=p_club and agenda_id=p_agenda;
 insert into public.external_match_players(club_id,agenda_id,identity_id,player_id,guest_id,display_name,player_position,goals,assists,saves,own_goals,motm,clean_sheet)
 select p_club,p_agenda,v.identity_id,v.player_id,v.guest_id,v.display_name,v.player_position,v.goals,v.assists,v.saves,v.own_goals,v.motm,v.clean_sheet from jsonb_to_recordset(facts) v(identity_id uuid,player_id uuid,guest_id uuid,display_name text,player_position text,goals integer,assists integer,saves integer,own_goals integer,motm boolean,clean_sheet boolean);
 insert into gasbola_private.guest_status_history(club_id,agenda_id,guest_id,actor_id,request_id,previous_status,new_status,guest_revision,action)
 select club_id,agenda_id,id,actor,p_request,status,'REJECTED',revision+1,'REJECT' from public.agenda_guests where club_id=p_club and agenda_id=p_agenda and status='PENDING';
 update public.agenda_guests set status='REJECTED',revision=revision+1 where club_id=p_club and agenda_id=p_agenda and status='PENDING';
 update public.club_agendas set status='CLOSED',guest_open=false,revision=revision+1 where club_id=p_club and id=p_agenda returning * into a;
 outcome:=jsonb_build_object('agenda_id',p_agenda,'revision',a.revision,'score_for',p_for,'score_against',p_against,'players',facts,'previous',previous);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.record_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text) from public,anon,authenticated;
grant execute on function gasbola_private.record_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text) to authenticated;
create function public.record_club_external_match(p_club uuid,p_agenda uuid,p_request uuid,p_revision bigint,p_for integer,p_against integer,p_players jsonb,p_motm uuid default null,p_clean_sheet uuid default null,p_goals boolean default true,p_assists boolean default true,p_reason text default '')
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.record_external_match(p_club,p_agenda,p_request,p_revision,p_for,p_against,p_players,p_motm,p_clean_sheet,p_goals,p_assists,p_reason); $$;
revoke all on function public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text) from public,anon,authenticated;
grant execute on function public.record_club_external_match(uuid,uuid,uuid,bigint,integer,integer,jsonb,uuid,uuid,boolean,boolean,text) to authenticated;
