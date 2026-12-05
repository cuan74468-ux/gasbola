-- Migrated photos only. Import transaction creates mappings; no Storage object writes.
create table gasbola_private.legacy_media_bindings(
 object_name text primary key check(object_name ~ '^legacy-regular-[0-9a-f]{64}\.jpg$'),
 batch_id uuid not null references gasbola_private.migration_batches(id),
 kind text not null check(kind in ('PROFILE','CLUB','SQUAD')),
 user_id uuid references auth.users(id),
 club_id uuid references public.clubs(id),
 season_id uuid references public.club_seasons(id),
 team_slot integer,
 content_sha256 text not null check(content_sha256 ~ '^[0-9a-f]{64}$'),
 bytes integer not null check(bytes between 20 and 40000),
 etag text not null check(etag ~ '^[0-9a-f]{32}-1$'),
 check((kind='PROFILE' and user_id is not null and club_id is null and season_id is null and team_slot is null) or (kind='CLUB' and user_id is null and club_id is not null and season_id is null and team_slot is null) or (kind='SQUAD' and user_id is null and club_id is not null and season_id is not null and team_slot between 1 and 8))
);
alter table gasbola_private.legacy_media_bindings enable row level security;
revoke all on gasbola_private.legacy_media_bindings from public,anon,authenticated,service_role;
create trigger legacy_media_bindings_immutable before update or delete on gasbola_private.legacy_media_bindings for each row execute function gasbola_private.legacy_history_immutable();
create function gasbola_private.bind_regular_legacy_media(p_batch uuid,p_rows jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare src jsonb; r jsonb; k text; part text; bits text[]; body bytea; path text; digest text; tag text; typ text; uid uuid; cid uuid; sid uuid; slot integer; source_club text; n integer:=0;
begin
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>160 then raise exception 'MEDIA_INPUT' using errcode='22023';end if;
 select s.raw_snapshot::jsonb into strict src from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id where b.id=p_batch and b.source_namespace='regular' and b.status='PLANNED';
 if exists(select 1 from gasbola_private.legacy_media_bindings) then raise exception 'MEDIA_TARGET_NOT_EMPTY' using errcode='55000';end if;
 for r in select value from jsonb_array_elements(p_rows) loop
  if jsonb_typeof(r) is distinct from 'object' or (select count(*) from jsonb_object_keys(r))<>2 or jsonb_typeof(r->'key') is distinct from 'string' or jsonb_typeof(r->'base64') is distinct from 'string' then raise exception 'MEDIA_INPUT' using errcode='22023';end if;
  k:=r->>'key';part:=r->>'base64';
  if char_length(k) not between 1 and 300 or char_length(part) not between 28 and 53336 or part !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'MEDIA_INPUT' using errcode='22023';end if;
  body:=decode(part,'base64');
  if octet_length(body) not between 20 and 40000 or substring(body from 1 for 2)<>decode('ffd8','hex') or substring(body from octet_length(body)-1 for 2)<>decode('ffd9','hex') then raise exception 'MEDIA_JPEG' using errcode='22023';end if;
  path:='legacy-regular-'||encode(sha256(convert_to(k,'UTF8')),'hex')||'.jpg';digest:=encode(sha256(body),'hex');tag:=md5(decode(md5(body),'hex'))||'-1';
  if not exists(select 1 from storage.buckets b where b.id='gasbola-media' and b.public=false and b.file_size_limit=5242880 and b.allowed_mime_types @> array['image/jpeg','image/png','image/webp']::text[] and cardinality(b.allowed_mime_types)=3) or not exists(select 1 from storage.objects o where o.bucket_id='gasbola-media' and o.name=path and o.metadata->>'size'=octet_length(body)::text and o.metadata->>'mimetype'='image/jpeg' and trim(both '"' from o.metadata->>'eTag')=tag) then raise exception 'MEDIA_DESTINATION_MISMATCH' using errcode='55000';end if;
  uid:=null;cid:=null;sid:=null;slot:=null;source_club:=null;
  typ:=split_part(k,':',1);
  if typ='PROFILE' then
   select target_id into strict uid from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and legacy_id=substring(k from 9);
   if not exists(select 1 from jsonb_array_elements(src->'profiles') x where x->>'uid'=substring(k from 9)) and not exists(select 1 from jsonb_array_elements(src->'members') x where x->>'uid'=substring(k from 9) and coalesce(x->'playerOnly'='true'::jsonb,false)=false) then raise exception 'MEDIA_PROFILE_REFERENCE' using errcode='22023';end if;
  elsif typ='CLUB' then
   source_club:=substring(k from 6);
  elsif typ='SQUAD' then
   bits:=string_to_array(substring(k from 7),'|');
   if cardinality(bits)<>3 or bits[1]<>'S' or bits[3]!~'^T[1-8]$' then raise exception 'MEDIA_SCOPE_REVIEW' using errcode='22023';end if;
   slot:=substring(bits[3] from 2)::integer;
   select x->>'clubId' into strict source_club from jsonb_array_elements(src->'seasons') x where x->>'id'=bits[2] and jsonb_typeof(x->'squadLogos'->bits[3])='string';
   sid:=md5('gasbola:regular:season:'||bits[2])::uuid;
  else raise exception 'MEDIA_SCOPE_REVIEW' using errcode='22023';
  end if;
  if source_club is not null then
   select target_id into strict cid from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='club' and legacy_id=source_club;
   if not exists(select 1 from public.clubs c where c.id=cid and c.workspace_kind='REGULAR') or not exists(select 1 from jsonb_array_elements(src->'clubs') x where x->>'id'=source_club) then raise exception 'MEDIA_CLUB_REFERENCE' using errcode='22023';end if;
   if sid is not null and not exists(select 1 from public.club_seasons s where s.id=sid and s.club_id=cid) then raise exception 'MEDIA_SEASON_REFERENCE' using errcode='22023';end if;
  end if;
  insert into gasbola_private.legacy_media_bindings values(path,p_batch,typ,uid,cid,sid,slot,digest,octet_length(body),tag);n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function gasbola_private.bind_regular_legacy_media(uuid,jsonb) from public,anon,authenticated,service_role;
create function gasbola_private.legacy_media_read_allowed(p_name text,p_metadata jsonb) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from gasbola_private.legacy_media_bindings m join gasbola_private.migration_batches b on b.id=m.batch_id and b.status='RECONCILED' and b.source_namespace='regular'
 where m.object_name=p_name and p_metadata->>'size'=m.bytes::text and p_metadata->>'mimetype'='image/jpeg' and trim(both '"' from p_metadata->>'eTag')=m.etag
 and (select gasbola_private.payment_proof_actor()) is not null
 and ((m.kind='PROFILE' and m.user_id=(select auth.uid())) or (m.kind in ('CLUB','SQUAD') and exists(select 1 from public.clubs c join public.club_memberships cm on cm.club_id=c.id where c.id=m.club_id and c.workspace_kind='REGULAR' and cm.user_id=(select auth.uid()) and ((c.status='APPROVED' and cm.status='APPROVED') or (m.kind='CLUB' and c.status='PENDING' and cm.status='PENDING' and cm.role='OWNER')) and (m.kind<>'SQUAD' or exists(select 1 from public.club_seasons s where s.id=m.season_id and s.club_id=c.id))))));
$$;
revoke all on function gasbola_private.legacy_media_read_allowed(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.legacy_media_read_allowed(text,jsonb) to authenticated;
create policy gasbola_media_read on storage.objects for select to authenticated using (bucket_id='gasbola-media' and gasbola_private.legacy_media_read_allowed(name,metadata));
create policy gasbola_media_read_guard on storage.objects as restrictive for select to authenticated using (bucket_id is distinct from 'gasbola-media' or gasbola_private.legacy_media_read_allowed(name,metadata));
create policy gasbola_media_anon_read_guard on storage.objects as restrictive for select to anon using (bucket_id is distinct from 'gasbola-media');
create policy gasbola_media_insert_guard on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id is distinct from 'gasbola-media');
create policy gasbola_media_update_guard on storage.objects as restrictive for update to anon,authenticated using(bucket_id is distinct from 'gasbola-media') with check(bucket_id is distinct from 'gasbola-media');
create policy gasbola_media_delete_guard on storage.objects as restrictive for delete to anon,authenticated using(bucket_id is distinct from 'gasbola-media');
create function gasbola_private.migrated_media_list(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=gasbola_private.workspace_read_actor(); result jsonb;
begin
 if p_club is not null and not exists(select 1 from public.clubs c join public.club_memberships m on m.club_id=c.id where c.id=p_club and c.workspace_kind='REGULAR' and m.user_id=actor and ((c.status='APPROVED' and m.status='APPROVED') or (c.status='PENDING' and m.status='PENDING' and m.role='OWNER'))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('kind',m.kind,'objectName',m.object_name,'clubId',m.club_id,'seasonId',m.season_id,'teamSlot',m.team_slot) order by m.object_name),'[]'::jsonb) into result from gasbola_private.legacy_media_bindings m join storage.objects o on o.bucket_id='gasbola-media' and o.name=m.object_name where ((m.kind='PROFILE' and m.user_id=actor) or (p_club is not null and m.club_id=p_club)) and gasbola_private.legacy_media_read_allowed(o.name,o.metadata);
 return result;
end $$;
revoke all on function gasbola_private.migrated_media_list(uuid) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.migrated_media_list(uuid) to authenticated;
create function public.get_migrated_media(p_club uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$ select gasbola_private.migrated_media_list(p_club) $$;
revoke all on function public.get_migrated_media(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_migrated_media(uuid) to authenticated;
