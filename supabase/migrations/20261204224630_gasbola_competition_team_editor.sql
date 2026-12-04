-- Competition editor: validate complete replacement sets before mutating unused fixture projections.
create function gasbola_private.edit_competition_teams(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_teams jsonb,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c public.club_competitions%rowtype; prior gasbola_private.attendance_requests%rowtype; payload jsonb; outcome jsonb; old jsonb; x jsonb; y jsonb; tid uuid; pid uuid; team_ids uuid[]:='{}'; player_ids uuid[]:='{}'; names text[]:='{}'; changed_teams uuid[]:='{}'; label_text text; color_text text; reason_text text:=coalesce(btrim(p_reason),''); expected_count integer;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_competition is null or p_request is null or p_revision is null or p_revision<0 or p_action is null or p_action not in ('IDENTITY','ROSTER') or jsonb_typeof(p_teams) is distinct from 'array' or octet_length(p_teams::text)>32768 or char_length(reason_text) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into c from public.club_competitions where club_id=p_club and id=p_competition for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','COMPETITION_'||p_action,'club',p_club,'competition',p_competition,'revision',p_revision,'teams',p_teams,'reason',reason_text);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 if c.revision<>p_revision then raise exception 'STALE' using errcode='40001'; end if;
 if (c.season_id is not null and exists(select 1 from public.club_seasons where club_id=p_club and id=c.season_id and (archived_at is not null or cancelled_at is not null))) or not exists(select 1 from public.match_fixtures where club_id=p_club and competition_id=p_competition) or exists(select 1 from public.match_fixtures f where f.club_id=p_club and f.competition_id=p_competition and (f.status<>'SCHEDULED' or f.clock_end_at is not null or (f.starts_at at time zone 'Asia/Jakarta')::date<(statement_timestamp() at time zone 'Asia/Jakarta')::date)) or exists(select 1 from public.match_events where club_id=p_club and competition_id=p_competition) or exists(select 1 from public.fixture_participants where club_id=p_club and competition_id=p_competition and (played or motm or clean_sheet)) or exists(select 1 from gasbola_private.attendance_requests ar where ar.club_id=p_club and ar.payload->>'competition'=p_competition::text and ar.payload->>'action' in ('MATCH_START','MATCH_PAUSE','MATCH_RESET','MATCH_FINISH','MATCH_REOPEN')) or (p_action='ROSTER' and exists(select 1 from public.fixture_replacements where club_id=p_club and competition_id=p_competition)) then raise exception 'SCHEDULE_LOCKED' using errcode='55000'; end if;
 select count(*) into expected_count from public.competition_teams where club_id=p_club and competition_id=p_competition;
 if expected_count not between 2 and 8 or jsonb_array_length(p_teams)<>expected_count then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
 for x in select value from jsonb_array_elements(p_teams) loop
  if jsonb_typeof(x) is distinct from 'object' or jsonb_typeof(x->'id') is distinct from 'string' then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
  begin tid:=(x->>'id')::uuid; exception when invalid_text_representation then raise exception 'INVALID_TEAMS' using errcode='22023'; end;
  if tid=any(team_ids) or not exists(select 1 from public.competition_teams where club_id=p_club and competition_id=p_competition and id=tid) then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
  team_ids:=array_append(team_ids,tid);
  if p_action='IDENTITY' then
   if not(x ?& array['id','label','color']) or (x-array['id','label','color'])<>'{}'::jsonb or jsonb_typeof(x->'label') is distinct from 'string' or jsonb_typeof(x->'color') is distinct from 'string' then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
   label_text:=btrim(x->>'label'); color_text:=lower(x->>'color');
   if char_length(label_text) not between 2 and 40 or color_text !~ '^#[0-9a-f]{6}$' or lower(label_text)=any(names) then raise exception 'INVALID_TEAMS' using errcode='22023'; end if;
   names:=array_append(names,lower(label_text));
  else
   if not(x ?& array['id','participant_ids']) or (x-array['id','participant_ids'])<>'{}'::jsonb or jsonb_typeof(x->'participant_ids') is distinct from 'array' then raise exception 'INVALID_ROSTER' using errcode='22023'; end if;
   if jsonb_array_length(x->'participant_ids') not between 1 and 100 then raise exception 'INVALID_ROSTER' using errcode='22023'; end if;
   for y in select value from jsonb_array_elements(x->'participant_ids') loop
    if jsonb_typeof(y) is distinct from 'string' then raise exception 'INVALID_ROSTER' using errcode='22023'; end if;
    begin pid:=(y#>>'{}')::uuid; exception when invalid_text_representation then raise exception 'INVALID_ROSTER' using errcode='22023'; end;
    if pid=any(player_ids) or not exists(select 1 from public.competition_participants where club_id=p_club and competition_id=p_competition and id=pid and not is_replacement) then raise exception 'INVALID_ROSTER' using errcode='22023'; end if;
    player_ids:=array_append(player_ids,pid);
    if exists(select 1 from public.competition_participants where club_id=p_club and competition_id=p_competition and id=pid and team_id<>tid) then
     changed_teams:=array_append(changed_teams,tid);
     changed_teams:=changed_teams||array(select team_id from public.competition_participants where club_id=p_club and competition_id=p_competition and id=pid);
    end if;
   end loop;
  end if;
 end loop;
 if p_action='ROSTER' and cardinality(player_ids)<>(select count(*) from public.competition_participants where club_id=p_club and competition_id=p_competition and not is_replacement) then raise exception 'INVALID_ROSTER' using errcode='22023'; end if;
 if p_action='IDENTITY' then
  select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]'::jsonb) into old from public.competition_teams t where t.club_id=p_club and t.competition_id=p_competition;
  for x in select value from jsonb_array_elements(p_teams) loop
   update public.competition_teams set label=btrim(x->>'label'),color=lower(x->>'color') where club_id=p_club and competition_id=p_competition and id=(x->>'id')::uuid;
  end loop;
 else
  select coalesce(jsonb_agg(to_jsonb(cp) order by cp.id),'[]'::jsonb) into old from public.competition_participants cp where cp.club_id=p_club and cp.competition_id=p_competition and not cp.is_replacement;
  if cardinality(changed_teams)>0 then
   update public.competition_participants set formation_x=null,formation_y=null where club_id=p_club and competition_id=p_competition and team_id=any(changed_teams) and not is_replacement;
   for x in select value from jsonb_array_elements(p_teams) loop
    update public.competition_participants set team_id=(x->>'id')::uuid where club_id=p_club and competition_id=p_competition and id in(select value::uuid from jsonb_array_elements_text(x->'participant_ids'));
   end loop;
   -- No event/history or active replacement exists at this point; regenerate only unused eligibility rows.
   delete from public.fixture_participants where club_id=p_club and competition_id=p_competition;
   insert into public.fixture_participants(club_id,competition_id,fixture_id,participant_id)
   select p_club,p_competition,f.id,cp.id from public.match_fixtures f join public.competition_participants cp on cp.club_id=f.club_id and cp.competition_id=f.competition_id and cp.team_id in(f.home_team_id,f.away_team_id) and not cp.is_replacement where f.club_id=p_club and f.competition_id=p_competition;
   update public.match_fixtures set revision=revision+1 where club_id=p_club and competition_id=p_competition;
  end if;
 end if;
 update public.club_competitions set revision=revision+1 where club_id=p_club and id=p_competition returning * into c;
 outcome:=jsonb_build_object('competition_id',p_competition,'revision',c.revision,'action',p_action,'previous',old,'formation_reset_teams',to_jsonb(array(select distinct v from unnest(changed_teams) v order by v)));
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text) from public,anon,authenticated;
grant execute on function gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text) to authenticated;
create function public.edit_club_competition_teams(p_club uuid,p_competition uuid,p_request uuid,p_revision bigint,p_action text,p_teams jsonb,p_reason text)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.edit_competition_teams(p_club,p_competition,p_request,p_revision,p_action,p_teams,p_reason); $$;
revoke all on function public.edit_club_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.edit_club_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text) to authenticated;
