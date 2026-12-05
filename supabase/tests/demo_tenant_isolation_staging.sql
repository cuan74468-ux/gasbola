begin;
insert into auth.users(id,aud,role,email) values
('19100000-0000-4000-8000-000000000001','authenticated','authenticated','demo-owner@example.invalid'),
('19100000-0000-4000-8000-000000000002','authenticated','authenticated','demo-other@example.invalid');
insert into public.clubs(id,name,sport,status,workspace_kind,admission_mode,public_showcase) values
('29100000-0000-4000-8000-000000000001','Synthetic regular','FUTSAL','APPROVED','REGULAR','OPEN',true),
('29100000-0000-4000-8000-000000000002','Synthetic staged demo','FUTSAL','APPROVED','DEMO','CLOSED',false);
insert into public.club_memberships(id,club_id,user_id,role,status) values
('39100000-0000-4000-8000-000000000001','29100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001','OWNER','APPROVED');
insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values
('49100000-0000-4000-8000-000000000001','regular',1,repeat('c',64),'PLANNED'),
('49100000-0000-4000-8000-000000000002','demo',1,repeat('d',64),'PLANNED');
insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,demo_eligible) values
('synthetic-demo-principal',sha256(convert_to('synthetic-demo-subject','UTF8')),'49100000-0000-4000-8000-000000000001',true),
('synthetic-regular-principal',sha256(convert_to('synthetic-regular-subject','UTF8')),'49100000-0000-4000-8000-000000000001',false);
insert into gasbola_private.demo_workspace_bindings(club_id,legacy_uid,source_batch_id) values
('29100000-0000-4000-8000-000000000002','synthetic-demo-principal','49100000-0000-4000-8000-000000000002');
insert into public.club_players(id,club_id,display_name,position,status,player_number) values
('59100000-0000-4000-8000-000000000001','29100000-0000-4000-8000-000000000002','Synthetic staged player','FW','APPROVED',1);
insert into public.club_agendas(id,club_id,kind,starts_at,venue,capacity,status,guest_open,guest_capacity) values
('69100000-0000-4000-8000-000000000001','29100000-0000-4000-8000-000000000002','INTERNAL_MATCH',now()+interval '1 day','Synthetic venue',10,'OPEN',false,0);
do $$ begin
 begin update public.clubs set workspace_kind='REGULAR' where id='29100000-0000-4000-8000-000000000002';raise exception 'RECLASSIFY_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'WORKSPACE_KIND_IMMUTABLE' then raise;end if;end;
 begin update public.clubs set public_showcase=true where id='29100000-0000-4000-8000-000000000002';raise exception 'PUBLIC_DEMO_ACCEPTED';exception when check_violation then null;end;
 begin update public.clubs set admission_mode='OPEN' where id='29100000-0000-4000-8000-000000000002';raise exception 'OPEN_DEMO_ACCEPTED';exception when check_violation then null;end;
 begin insert into public.club_memberships(club_id,user_id,role,status) values('29100000-0000-4000-8000-000000000002','19100000-0000-4000-8000-000000000001','OWNER','APPROVED');raise exception 'DEMO_MEMBERSHIP_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'DEMO_ACCESS_NOT_RELEASED' then raise;end if;end;
 begin update public.club_agendas set guest_open=true,guest_capacity=5 where id='69100000-0000-4000-8000-000000000001';raise exception 'DEMO_GUEST_OPEN_ACCEPTED';exception when object_not_in_prerequisite_state then if sqlerrm<>'DEMO_ACCESS_NOT_RELEASED' then raise;end if;end;
 begin update gasbola_private.demo_workspace_bindings set legacy_uid='synthetic-regular-principal';raise exception 'UNENTITLED_BINDING_ACCEPTED';exception when invalid_parameter_value then null;end;
 begin update gasbola_private.demo_workspace_bindings set source_batch_id='49100000-0000-4000-8000-000000000001';raise exception 'REGULAR_BATCH_ACCEPTED';exception when invalid_parameter_value then null;end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
do $$ begin
 if not exists(select 1 from public.clubs where id='29100000-0000-4000-8000-000000000001') then raise exception 'REGULAR_ACCESS_REGRESSION';end if;
 if exists(select 1 from public.clubs where id='29100000-0000-4000-8000-000000000002') or exists(select 1 from public.club_players where club_id='29100000-0000-4000-8000-000000000002') or exists(select 1 from public.club_agendas where club_id='29100000-0000-4000-8000-000000000002') then raise exception 'DEMO_DATA_LEAK';end if;
 if exists(select 1 from public.discover_clubs('Synthetic staged demo')) then raise exception 'DEMO_DISCOVERABLE';end if;
 if not exists(select 1 from public.discover_clubs('Synthetic regular')) then raise exception 'REGULAR_DISCOVERY_REGRESSION';end if;
 begin perform count(*) from gasbola_private.demo_workspace_bindings;raise exception 'PRIVATE_BINDING_READ';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS: staged demo tenant isolation' as result;
rollback;
