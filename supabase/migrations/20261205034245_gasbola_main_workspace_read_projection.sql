-- Read-only projection for the existing app shell. No legacy writes or payment release.
create function gasbola_private.workspace_read_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=gasbola_private.payment_proof_actor();
begin
 if u is null then raise exception 'AUTH_REQUIRED' using errcode='42501';end if;
 return u;
end $$;
revoke all on function gasbola_private.workspace_read_actor() from public,anon,authenticated,service_role;
grant execute on function gasbola_private.workspace_read_actor() to authenticated;

create function public.get_workspace_read_snapshot(p_club uuid default null) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); own jsonb; clubs jsonb; chosen uuid; players jsonb:='[]'; agendas jsonb:='[]'; seasons jsonb:='[]'; comps jsonb:='[]'; teams jsonb:='[]'; fixtures jsonb:='[]';
begin
 select to_jsonb(x) into own from (select user_id,display_name,city,position,jersey_number,username,revision from public.profiles where user_id=actor) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]'::jsonb) into clubs
 from (select c.id,c.name,c.sport,c.status,c.city,c.venue,c.caption,c.revision,m.role,m.status as member_status
 from public.clubs c join public.club_memberships m on m.club_id=c.id and m.user_id=actor
 where c.workspace_kind='REGULAR' and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING' and m.role='OWNER'))
 order by c.name,c.id limit 101) x;
 if jsonb_array_length(clubs)>100 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 if p_club is not null then
  if not exists(select 1 from jsonb_array_elements(clubs) x where x->>'id'=p_club::text) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  chosen:=p_club;
 else
  select (x->>'id')::uuid into chosen from jsonb_array_elements(clubs) x order by (x->>'status'='APPROVED') desc,(x->>'role'='OWNER') desc,x->>'name',x->>'id' limit 1;
 end if;
 if chosen is not null then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.player_number,x.id),'[]'::jsonb) into players from
   (select id,display_name,player_number,jersey_number,position,status,revision from public.club_players where club_id=chosen order by player_number,id limit 501) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at,x.id),'[]'::jsonb) into agendas from
   (select id,kind,starts_at,venue,capacity,status,archived_at,opponent_name,revision from public.club_agendas where club_id=chosen order by starts_at,id limit 501) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_on,x.id),'[]'::jsonb) into seasons from
   (select id,name,starts_on,ends_on,capacity,registration_open,archived_at,cancelled_at,revision from public.club_seasons where club_id=chosen order by starts_on,id limit 501) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]'::jsonb) into comps from
   (select id,season_id,agenda_id,name,format,venue,revision from public.club_competitions where club_id=chosen order by name,id limit 501) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.competition_id,x.team_slot,x.id),'[]'::jsonb) into teams from
   (select id,competition_id,label,team_slot from public.competition_teams where club_id=chosen order by competition_id,team_slot,id limit 2001) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.starts_at,x.id),'[]'::jsonb) into fixtures from
   (select id,competition_id,home_team_id,away_team_id,starts_at,status,home_score,away_score,revision from public.match_fixtures where club_id=chosen order by starts_at,id limit 2001) x;
 end if;
 if jsonb_array_length(players)>500 or jsonb_array_length(agendas)>500 or jsonb_array_length(seasons)>500 or jsonb_array_length(comps)>500 or jsonb_array_length(teams)>2000 or jsonb_array_length(fixtures)>2000 then raise exception 'WORKSPACE_READ_LIMIT' using errcode='54000';end if;
 return jsonb_build_object('contract','GASBOLA_WORKSPACE_READ_V1','userId',actor,'profile',own,'clubs',clubs,'selectedClubId',chosen,'players',players,'agendas',agendas,'seasons',seasons,'competitions',comps,'teams',teams,'fixtures',fixtures,'writeEnabled',false,'demoEnabled',false,'paymentEnabled',false);
end $$;
revoke all on function public.get_workspace_read_snapshot(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_workspace_read_snapshot(uuid) to authenticated;
