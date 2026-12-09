-- Candidate only: preserve existing private media bucket and all existing jersey paths.
begin;
do $$ begin
 if not exists(select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity) or (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('gasbola_media_read','gasbola_media_read_guard','gasbola_media_anon_read_guard','gasbola_media_insert_guard','gasbola_media_update_guard','gasbola_media_delete_guard'))<>6 then raise exception 'MEDIA_POLICY_PREREQUISITE';end if;
 if not exists(select 1 from storage.buckets where id='gasbola-media' and public=false and file_size_limit=5242880 and allowed_mime_types @> array['image/webp']::text[]) then raise exception 'MEDIA_BUCKET_PREREQUISITE';end if;
end $$;
create function gasbola_private.club_cover_object_allowed(p_name text,p_write boolean)
returns boolean language sql stable security definer set search_path=''
as $body$
 select coalesce(p_write is not null and p_name ~ '^cover/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/profile[.]webp$'
 and exists(select 1 from public.clubs c join public.club_memberships m on m.club_id=c.id
 where c.id::text=split_part(p_name,'/',2) and c.workspace_kind='REGULAR' and c.status='APPROVED'
 and m.user_id=(select gasbola_private.payment_proof_actor()) and m.status='APPROVED' and (not p_write or m.role='OWNER')),false)
$body$;
revoke all on function gasbola_private.club_cover_object_allowed(text,boolean) from public,anon,authenticated,service_role;
grant execute on function gasbola_private.club_cover_object_allowed(text,boolean) to authenticated;
alter policy gasbola_media_read on storage.objects using (bucket_id='gasbola-media' and (gasbola_private.legacy_media_read_allowed(name,metadata) or gasbola_private.jersey_object_allowed(name,false) or gasbola_private.club_cover_object_allowed(name,false)));
alter policy gasbola_media_read_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or gasbola_private.legacy_media_read_allowed(name,metadata) or gasbola_private.jersey_object_allowed(name,false) or gasbola_private.club_cover_object_allowed(name,false));
alter policy gasbola_media_insert_guard on storage.objects with check (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true) or gasbola_private.club_cover_object_allowed(name,true)) else false end);
alter policy gasbola_media_update_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true) or gasbola_private.club_cover_object_allowed(name,true)) else false end) with check (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true) or gasbola_private.club_cover_object_allowed(name,true)) else false end);
alter policy gasbola_media_delete_guard on storage.objects using (bucket_id is distinct from 'gasbola-media' or case when current_user='authenticated' then (gasbola_private.jersey_object_allowed(name,true) or gasbola_private.club_cover_object_allowed(name,true)) else false end);

create policy gasbola_cover_insert on storage.objects for insert to authenticated with check (bucket_id='gasbola-media' and gasbola_private.club_cover_object_allowed(name,true));
create policy gasbola_cover_update on storage.objects for update to authenticated using (bucket_id='gasbola-media' and gasbola_private.club_cover_object_allowed(name,true)) with check (bucket_id='gasbola-media' and gasbola_private.club_cover_object_allowed(name,true));
create policy gasbola_cover_delete on storage.objects for delete to authenticated using (bucket_id='gasbola-media' and gasbola_private.club_cover_object_allowed(name,true));
commit;
