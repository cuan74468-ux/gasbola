-- Synthetic metadata fixture only, isolated CI. Never run against production storage.
begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
 ('19700000-0000-4000-8000-000000000001','authenticated','authenticated','cover-owner@example.invalid',false),
 ('19700000-0000-4000-8000-000000000002','authenticated','authenticated','cover-member@example.invalid',false),
 ('19700000-0000-4000-8000-000000000003','authenticated','authenticated','cover-outsider@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
 ('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),
 ('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind) values
 ('39700000-0000-4000-8000-000000000001','Cover club','FUTSAL','APPROVED','REGULAR'),
 ('39700000-0000-4000-8000-000000000002','Other cover club','FUTSAL','APPROVED','REGULAR');
insert into public.club_memberships(id,club_id,user_id,role,status) values
 ('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),
 ('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
 ('49700000-0000-4000-8000-000000000003','39700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000003','OWNER','APPROVED');
set local role authenticated;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare k text:='cover/39700000-0000-4000-8000-000000000001/profile.webp'; other text:='cover/39700000-0000-4000-8000-000000000002/profile.webp'; n integer;
begin
 if not gasbola_private.club_cover_object_allowed(k,true) or not gasbola_private.club_cover_object_allowed(k,false) or gasbola_private.club_cover_object_allowed(other,false) or gasbola_private.club_cover_object_allowed(k||'/extra',true) or gasbola_private.club_cover_object_allowed(k,null) then raise exception 'COVER_SCOPE';end if;
 if not gasbola_private.jersey_object_allowed('jersey/39700000-0000-4000-8000-000000000001/primary.webp',true) then raise exception 'JERSEY_REGRESSION';end if;
 insert into storage.objects(bucket_id,name,owner_id,metadata) values ('gasbola-media',k,auth.uid()::text,'{"mimetype":"image/webp","size":100}');
 update storage.objects set metadata='{"mimetype":"image/webp","size":101}' where bucket_id='gasbola-media' and name=k;get diagnostics n=row_count;if n<>1 then raise exception 'OWNER_UPDATE';end if;
 begin insert into storage.objects(bucket_id,name,owner_id) values('gasbola-media',other,auth.uid()::text);raise exception 'CROSS_CLUB_INSERT';exception when insufficient_privilege then null;end;
 begin update storage.objects set name=other where bucket_id='gasbola-media' and name=k;raise exception 'CROSS_CLUB_MOVE';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000002","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
do $$ declare k text:='cover/39700000-0000-4000-8000-000000000001/profile.webp';n integer;begin
 if not exists(select 1 from storage.objects where bucket_id='gasbola-media' and name=k) or gasbola_private.club_cover_object_allowed(k,true) then raise exception 'MEMBER_SCOPE';end if;
 update storage.objects set metadata='{}' where bucket_id='gasbola-media' and name=k;get diagnostics n=row_count;if n<>0 then raise exception 'MEMBER_UPDATE';end if;
 delete from storage.objects where bucket_id='gasbola-media' and name=k;get diagnostics n=row_count;if n<>0 then raise exception 'MEMBER_DELETE';end if;
end $$;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000003","session_id":"29700000-0000-4000-8000-000000000003","is_anonymous":false}',true);
do $$ begin if exists(select 1 from storage.objects where bucket_id='gasbola-media' and name like 'cover/39700000-0000-4000-8000-000000000001/%') then raise exception 'OUTSIDER_READ';end if;end $$;
reset role;
-- Resolve private-schema function OID under the privileged test harness,
-- not under anon (which intentionally lacks schema USAGE).
do $cover_acl$ declare f oid:=to_regprocedure('gasbola_private.club_cover_object_allowed(text,boolean)');begin
 if f is null or has_function_privilege('anon',f,'EXECUTE') or has_schema_privilege('anon','gasbola_private','USAGE') then raise exception 'ANON_GRANTS';end if;
 if not has_function_privilege('authenticated',f,'EXECUTE') then raise exception 'AUTHENTICATED_GRANT_MISSING';end if;
end $cover_acl$;
set local role anon;
do $cover_acl$ declare k text:='cover/39700000-0000-4000-8000-000000000001/profile.webp';n integer;begin
 if exists(select 1 from storage.objects where bucket_id='gasbola-media') then raise exception 'ANON_READ';end if;
 begin perform gasbola_private.club_cover_object_allowed(k,false);raise exception 'ANON_FUNCTION_EXECUTION';exception when insufficient_privilege then null;end;
 begin insert into storage.objects(bucket_id,name,owner_id) values('gasbola-media','cover/39700000-0000-4000-8000-000000000002/profile.webp',null);raise exception 'ANON_INSERT';exception when insufficient_privilege then null;end;
 update storage.objects set metadata='{}' where bucket_id='gasbola-media' and name=k;get diagnostics n=row_count;if n<>0 then raise exception 'ANON_UPDATE';end if;
 delete from storage.objects where bucket_id='gasbola-media' and name=k;get diagnostics n=row_count;if n<>0 then raise exception 'ANON_DELETE';end if;
end $cover_acl$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":true}',true);
do $$ begin if gasbola_private.club_cover_object_allowed('cover/39700000-0000-4000-8000-000000000001/profile.webp',false) then raise exception 'ANON_SESSION';end if;end $$;
select set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
do $$ declare n integer;begin delete from storage.objects where bucket_id='gasbola-media' and name='cover/39700000-0000-4000-8000-000000000001/profile.webp';get diagnostics n=row_count;if n<>1 then raise exception 'OWNER_DELETE';end if;end $$;
reset role;
rollback;
select 'CANONICAL_CLUB_COVER_SCOPE_PASS';
