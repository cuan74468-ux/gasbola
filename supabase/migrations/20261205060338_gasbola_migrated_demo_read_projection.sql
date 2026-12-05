-- Separate read-only demo access: exact verified Google subject + reconciled entitlement.
-- Never create a club membership or relax the existing demo mutation guards.
create function gasbola_private.migrated_demo_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); subject text; chosen uuid; legacy text; batch uuid; own jsonb; club jsonb; profile_src jsonb; raw jsonb; club_src jsonb; choice text; players jsonb:='[]'; agendas jsonb:='[]'; seasons jsonb:='[]'; comps jsonb:='[]'; teams jsonb:='[]'; fixtures jsonb:='[]';
begin
 if (select count(*) from auth.identities i where i.user_id=actor and i.provider='google')=1 then
  select i.provider_id into subject from auth.identities i join auth.users u on u.id=i.user_id where i.user_id=actor and i.provider='google' and i.provider_id=i.identity_data->>'sub' and i.identity_data->>'email_verified'='true' and u.email_confirmed_at is not null;
 end if;
 if subject is not null then
  select d.club_id,r.legacy_uid,d.source_batch_id into chosen,legacy,batch
  from gasbola_private.demo_workspace_bindings d
  join gasbola_private.legacy_account_reservations r on r.legacy_uid=d.legacy_uid and r.demo_eligible
  join gasbola_private.legacy_identity_map m on m.source_namespace='regular' and m.entity_type='account' and m.legacy_id=r.legacy_uid and m.target_id=actor
  join gasbola_private.migration_batches b on b.id=d.source_batch_id and b.source_namespace='demo' and b.status='RECONCILED'
  join gasbola_private.migration_batches rb on rb.id=r.source_batch_id and rb.source_namespace='regular' and rb.status='RECONCILED'
  join public.clubs c on c.id=d.club_id and c.workspace_kind='DEMO' and c.status='APPROVED'
  where r.google_subject_sha256=sha256(convert_to(subject,'UTF8'));
 end if;
 if chosen is null then return jsonb_build_object('contract','GASBOLA_DEMO_READ_V1','userId',actor,'available',false,'writeEnabled',false,'paymentEnabled',false);end if;
 select s.raw_snapshot::jsonb into strict raw from gasbola_private.legacy_source_snapshots s where s.batch_id=batch and s.source_namespace='demo';
 select x into strict club_src from jsonb_array_elements(raw->'clubs') x join gasbola_private.legacy_identity_map m on m.source_namespace='demo' and m.entity_type='club' and m.legacy_id=x->>'id' and m.target_id=chosen where x->>'requestedBy'=legacy;
 select x into profile_src from jsonb_array_elements(raw->'profiles') x where x->>'uid'=legacy;
 if profile_src is not null then
  own:=jsonb_build_object('display_name',left(profile_src->>'name',100),'city',left(profile_src->>'city',100),'position',left(profile_src->>'position',8),'bio',left(profile_src->>'demoBio',2000));
 end if;
 choice:=club_src->'businessDraft'->>'payment';
 if choice is not null and choice not in ('UNDECIDED','DANA','EXISTING_QRIS','TRANSFER') then raise exception 'DEMO_DRAFT_REVIEW' using errcode='22023';end if;
 if club_src->'businessDraft'->'offers' is not null and club_src->'businessDraft'->'offers'<>'[]'::jsonb then raise exception 'DEMO_DRAFT_REVIEW' using errcode='22023';end if;
 select to_jsonb(x) into strict club from (select id,name,sport,status,city,venue,caption from public.clubs where id=chosen and workspace_kind='DEMO') x;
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

 return jsonb_build_object('contract','GASBOLA_DEMO_READ_V1','userId',actor,'available',true,'club',club,'profile',own,'players',players,'agendas',agendas,'seasons',seasons,'competitions',comps,'teams',teams,'fixtures',fixtures,'paymentChoice',choice,'writeEnabled',false,'paymentEnabled',false);
end $$;
revoke all on function gasbola_private.migrated_demo_snapshot() from public,anon,authenticated,service_role;
grant execute on function gasbola_private.migrated_demo_snapshot() to authenticated;
create function public.get_migrated_demo_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$ select gasbola_private.migrated_demo_snapshot() $$;
revoke all on function public.get_migrated_demo_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.get_migrated_demo_snapshot() to authenticated;
