begin;
insert into auth.users(id,aud,role,email,is_anonymous) values
('15110000-0000-4000-8000-000000000001','authenticated','authenticated','setup-owner@example.invalid',false),
('15110000-0000-4000-8000-000000000002','authenticated','authenticated','setup-other@example.invalid',false);
insert into auth.sessions(id,user_id,not_after) values
('25110000-0000-4000-8000-000000000001','15110000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('25110000-0000-4000-8000-000000000002','15110000-0000-4000-8000-000000000002',now()+interval '1 hour');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode) values
('35110000-0000-4000-8000-000000000001','Setup Test','FUTSAL','PENDING','REGULAR','CLOSED'),
('35110000-0000-4000-8000-000000000002','Setup Other','FUTSAL','APPROVED','REGULAR','CLOSED'),
('35110000-0000-4000-8000-000000000003','Setup Demo','FUTSAL','APPROVED','DEMO','CLOSED');
insert into public.club_memberships(club_id,user_id,role,status) values
('35110000-0000-4000-8000-000000000001','15110000-0000-4000-8000-000000000001','OWNER','PENDING'),
('35110000-0000-4000-8000-000000000002','15110000-0000-4000-8000-000000000002','OWNER','APPROVED');
insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values
('regular','account','setup-owner','15110000-0000-4000-8000-000000000001'),
('regular','club','setup-club','35110000-0000-4000-8000-000000000001');
do $$ declare raw text:='{"rev":17,"profiles":[],"clubs":[{"id":"setup-club","requestedBy":"setup-owner","privateSetup":true,"inviteCode":"PRIVATE","businessDraft":{"payment":"DANA","offers":[{"category":"MABAR","title":"Uji penawaran","price":10000}]}}],"members":[],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}'; bid uuid;begin
 insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values('regular',17,encode(sha256(convert_to(raw,'UTF8')),'hex'),'PLANNED') returning id into bid;
 perform gasbola_private.preserve_legacy_source(bid,raw);
 update gasbola_private.migration_batches set status='RECONCILED' where id=bid;
end $$;
set local role authenticated;
do $$ declare r jsonb;begin
 perform set_config('request.jwt.claim.sub','15110000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"sub":"15110000-0000-4000-8000-000000000001","session_id":"25110000-0000-4000-8000-000000000001","is_anonymous":false}',true);
 r:=public.get_migrated_club_setup('35110000-0000-4000-8000-000000000001');
 if r->>'hasDraft'<>'true' or r->>'privateSetup'<>'true' or r->>'sourceRevision'<>'17' or r->>'paymentEnabled'<>'false' or r->>'readOnly'<>'true' or r->'offers'->0->>'price'<>'10000' or r::text like '%PRIVATE%' or r::text like '%setup-owner%' then raise exception 'SETUP_PROJECTION';end if;
 begin perform public.get_migrated_club_setup('35110000-0000-4000-8000-000000000002');raise exception 'CROSS_CLUB';exception when insufficient_privilege then null;end;
 begin perform public.get_migrated_club_setup('35110000-0000-4000-8000-000000000003');raise exception 'DEMO_READ';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub','15110000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"sub":"15110000-0000-4000-8000-000000000002","session_id":"25110000-0000-4000-8000-000000000002","is_anonymous":false}',true);
 begin perform public.get_migrated_club_setup('35110000-0000-4000-8000-000000000001');raise exception 'OTHER_OWNER';exception when insufficient_privilege then null;end;
 r:=public.get_migrated_club_setup('35110000-0000-4000-8000-000000000002');if r->>'hasDraft'<>'false' then raise exception 'EMPTY_SETUP';end if;
 if has_function_privilege('anon','public.get_migrated_club_setup(uuid)','EXECUTE') or has_function_privilege('service_role','public.get_migrated_club_setup(uuid)','EXECUTE') then raise exception 'GRANTS';end if;
end $$;
reset role;
select 'PASS: migrated setup draft pending owner scope and no activation' result;
rollback;