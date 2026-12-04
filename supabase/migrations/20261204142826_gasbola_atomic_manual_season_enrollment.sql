-- Atomic manual player creation + season enrollment, using the existing authorized engines.
create function gasbola_private.add_manual_player_to_season(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_name text,p_position text,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior gasbola_private.attendance_requests%rowtype; payload jsonb; player_result jsonb; entry_result jsonb; outcome jsonb; v_reason text:=coalesce(btrim(p_reason),'');
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if p_club is null or p_season is null or p_player is null or p_request is null or p_revision is null or p_revision<0 or p_name is null or char_length(btrim(p_name)) not between 1 and 60 or p_position is null or p_position not in ('GK','DF','MF','FW') or char_length(v_reason) not between 3 and 180 then raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.clubs where id=p_club and status='APPROVED' for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 perform 1 from public.club_memberships where club_id=p_club and user_id=actor and status='APPROVED' and role in ('OWNER','MATCH_ADMIN') for share;
 if not found then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 payload:=jsonb_build_object('action','ROSTER_ADD_SEASON','club',p_club,'season',p_season,'player',p_player,'revision',p_revision,'name',btrim(p_name),'position',p_position,'reason',v_reason);
 insert into gasbola_private.attendance_requests(actor_id,request_id,club_id,payload) values(actor,p_request,p_club,payload) on conflict(actor_id,request_id) do nothing;
 if not found then
  select * into prior from gasbola_private.attendance_requests where actor_id=actor and request_id=p_request;
  if prior.payload is distinct from payload or prior.result is null then raise exception 'REQUEST_CONFLICT' using errcode='22023'; end if;
  return prior.result;
 end if;
 player_result:=gasbola_private.manage_manual_roster(p_club,p_player,gen_random_uuid(),'ADD',-1,p_name,p_position,null,null,v_reason);
 entry_result:=gasbola_private.manage_season_entry(p_club,p_season,p_player,gen_random_uuid(),'ADD',p_revision,v_reason);
 outcome:=jsonb_build_object('player',player_result,'entry',entry_result);
 update gasbola_private.attendance_requests set result=outcome where actor_id=actor and request_id=p_request;
 return outcome;
end $$;
revoke all on function gasbola_private.add_manual_player_to_season(uuid,uuid,uuid,uuid,bigint,text,text,text) from public,anon,authenticated;
grant execute on function gasbola_private.add_manual_player_to_season(uuid,uuid,uuid,uuid,bigint,text,text,text) to authenticated;
create function public.add_manual_player_to_club_season(p_club uuid,p_season uuid,p_player uuid,p_request uuid,p_revision bigint,p_name text,p_position text,p_reason text)
returns jsonb language sql security invoker set search_path='' as $$ select gasbola_private.add_manual_player_to_season(p_club,p_season,p_player,p_request,p_revision,p_name,p_position,p_reason); $$;
revoke all on function public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text) to authenticated;
comment on function public.add_manual_player_to_club_season(uuid,uuid,uuid,uuid,bigint,text,text,text) is 'Atomic manual roster add + season enrollment. Same club lock and shared receipts, full rollback if either operation fails.';
