-- Narrow, read-only reconstruction of original setup draft. No operational privileges.
create function gasbola_private.migrated_club_setup(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); item jsonb; draft jsonb; offer jsonb; offers jsonb:='[]'::jsonb; seen text[]:='{}'; rev bigint; n integer; choice text;
begin
 if not exists(select 1 from public.clubs c join public.club_memberships m on m.club_id=c.id where c.id=p_club and c.workspace_kind='REGULAR' and m.user_id=actor and m.role='OWNER' and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING'))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select count(*) into n from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id and b.status='RECONCILED' join gasbola_private.legacy_identity_map cm on cm.source_namespace='regular' and cm.entity_type='club' and cm.target_id=p_club cross join lateral jsonb_array_elements(s.raw_snapshot::jsonb->'clubs') x join gasbola_private.legacy_identity_map am on am.source_namespace='regular' and am.entity_type='account' and am.legacy_id=x->>'requestedBy' and am.target_id=actor where s.source_namespace='regular' and x->>'id'=cm.legacy_id;
 if n=0 then return jsonb_build_object('clubId',p_club,'hasDraft',false,'privateSetup',false,'sourceRevision',null,'paymentChoice',null,'offers','[]'::jsonb,'readOnly',true,'paymentEnabled',false);end if;
 if n<>1 then raise exception 'SOURCE_SETUP_AMBIGUOUS' using errcode='55000';end if;
 select x,s.source_revision into strict item,rev from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id and b.status='RECONCILED' join gasbola_private.legacy_identity_map cm on cm.source_namespace='regular' and cm.entity_type='club' and cm.target_id=p_club cross join lateral jsonb_array_elements(s.raw_snapshot::jsonb->'clubs') x join gasbola_private.legacy_identity_map am on am.source_namespace='regular' and am.entity_type='account' and am.legacy_id=x->>'requestedBy' and am.target_id=actor where s.source_namespace='regular' and x->>'id'=cm.legacy_id;
 if item ? 'privateSetup' and jsonb_typeof(item->'privateSetup') not in ('boolean','null') then raise exception 'SOURCE_SETUP_INVALID' using errcode='22023';end if;
 draft:=item->'businessDraft';
 if draft is not null and draft<>'null'::jsonb then
  if jsonb_typeof(draft)<>'object' or (select count(*) from jsonb_object_keys(draft))<>2 or jsonb_typeof(draft->'payment') is distinct from 'string' or jsonb_typeof(draft->'offers') is distinct from 'array' then raise exception 'SOURCE_SETUP_INVALID' using errcode='22023';end if;
  choice:=draft->>'payment';
  if choice not in ('UNDECIDED','DANA','EXISTING_QRIS','TRANSFER') or jsonb_array_length(draft->'offers')>8 then raise exception 'SOURCE_SETUP_INVALID' using errcode='22023';end if;
  for offer in select value from jsonb_array_elements(draft->'offers') loop
   if jsonb_typeof(offer)<>'object' or (select count(*) from jsonb_object_keys(offer))<>3 or jsonb_typeof(offer->'category') is distinct from 'string' or jsonb_typeof(offer->'title') is distinct from 'string' or jsonb_typeof(offer->'price') is distinct from 'number' then raise exception 'SOURCE_SETUP_INVALID' using errcode='22023';end if;
   if offer->>'category' not in ('MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE') or (offer->>'category')=any(seen) or char_length(offer->>'title') not between 2 and 80 or (offer->>'price') !~ '^[0-9]{1,8}$' or (offer->>'price')::numeric>10000000 then raise exception 'SOURCE_SETUP_INVALID' using errcode='22023';end if;
   seen:=array_append(seen,offer->>'category');offers:=offers||jsonb_build_array(jsonb_build_object('category',offer->>'category','title',offer->>'title','price',(offer->>'price')::integer));
  end loop;
 end if;
 return jsonb_build_object('clubId',p_club,'hasDraft',choice is not null,'privateSetup',coalesce(item->'privateSetup'='true'::jsonb,false),'sourceRevision',rev,'paymentChoice',choice,'offers',offers,'readOnly',true,'paymentEnabled',false);
end $$;
revoke all on function gasbola_private.migrated_club_setup(uuid) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.migrated_club_setup(uuid) to authenticated;
create function public.get_migrated_club_setup(p_club uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select gasbola_private.migrated_club_setup(p_club) $$;
revoke all on function public.get_migrated_club_setup(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_migrated_club_setup(uuid) to authenticated;
