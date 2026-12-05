begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous) values ('19000000-0000-4000-8000-000000000061','authenticated','authenticated','deferred-restore@example.invalid',now(),false),('19000000-0000-4000-8000-000000000062','authenticated','authenticated','deferred-other@example.invalid',now(),false);
insert into auth.identities(provider_id,user_id,identity_data,provider) values ('deferred-verified-test','19000000-0000-4000-8000-000000000061','{"sub":"deferred-verified-test","email_verified":true}','google'),('other-verified-test','19000000-0000-4000-8000-000000000062','{"sub":"other-verified-test","email_verified":true}','google');
insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values('39000000-0000-4000-8000-000000000061','regular',1,encode(sha256(convert_to('{"rev":1,"profiles":[],"clubs":[{"id":"deferred-club-test","requestedBy":"deferred-owner-test","status":"APPROVED"}],"members":[{"id":"deferred-member-test","uid":"deferred-owner-test","clubId":"deferred-club-test","role":"OWNER","status":"APPROVED"}],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}','UTF8')),'hex'),'PLANNED');
select gasbola_private.preserve_legacy_source('39000000-0000-4000-8000-000000000061','{"rev":1,"profiles":[],"clubs":[{"id":"deferred-club-test","requestedBy":"deferred-owner-test","status":"APPROVED"}],"members":[{"id":"deferred-member-test","uid":"deferred-owner-test","clubId":"deferred-club-test","role":"OWNER","status":"APPROVED"}],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}');
update gasbola_private.migration_batches set status='RECONCILED' where id='39000000-0000-4000-8000-000000000061';
insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,link_enabled,demo_eligible) values ('deferred-owner-test',sha256(convert_to('deferred-verified-test','UTF8')),'39000000-0000-4000-8000-000000000061',false,false);
insert into public.clubs(id,name,sport,status,admission_mode,public_showcase) values(md5('gasbola:regular:club:deferred-club-test')::uuid,'Synthetic deferred','FUTSAL','APPROVED','CLOSED',false);
insert into public.club_players(id,club_id,display_name,position) values(md5('gasbola:regular:player:deferred-member-test')::uuid,md5('gasbola:regular:club:deferred-club-test')::uuid,'Synthetic owner','FW');
insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values ('regular','club','deferred-club-test',md5('gasbola:regular:club:deferred-club-test')::uuid),('regular','player','deferred-member-test',md5('gasbola:regular:player:deferred-member-test')::uuid);
select set_config('gasbola.recovery.legacy_uid','deferred-owner-test',true),set_config('gasbola.recovery.auth_uid','19000000-0000-4000-8000-000000000062',true);
do $test$ begin begin 
declare legacy_uid_input text:=current_setting('gasbola.recovery.legacy_uid');
 actor uuid:=current_setting('gasbola.recovery.auth_uid')::uuid;
 reservation gasbola_private.legacy_account_reservations%rowtype;
 snapshot jsonb; raw text; digest text; c jsonb; m jsonb; club_id_input uuid; player_id_input uuid; membership_id_input uuid;
begin
 select r.* into strict reservation from gasbola_private.legacy_account_reservations r join gasbola_private.migration_batches b on b.id=r.source_batch_id
 where r.legacy_uid=legacy_uid_input and not r.link_enabled and not r.demo_eligible and b.source_namespace='regular' and b.status='RECONCILED' for update of r;
 if (select count(*) from auth.identities where user_id=actor and provider='google')<>1 or not exists(
  select 1 from auth.identities i join auth.users u on u.id=i.user_id where i.user_id=actor and i.provider='google' and i.provider_id=i.identity_data->>'sub'
  and i.identity_data->>'email_verified'='true' and u.email_confirmed_at is not null and not u.is_anonymous and sha256(convert_to(i.provider_id,'UTF8'))=reservation.google_subject_sha256
 ) then raise exception 'RECOVERY_IDENTITY_MISMATCH' using errcode='42501'; end if;
 select s.raw_snapshot,b.source_sha256 into strict raw,digest from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id where s.batch_id=reservation.source_batch_id and s.source_namespace='regular';
 if encode(sha256(convert_to(raw,'UTF8')),'hex')<>digest then raise exception 'RECOVERY_SNAPSHOT_CHANGED';end if;
 snapshot:=raw::jsonb;
 if exists(select 1 from jsonb_array_elements(snapshot->'profiles') x where x->>'uid'=legacy_uid_input) then raise exception 'RECOVERY_PROFILE_REVIEW';end if;
 select x into strict c from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input and x->>'status'='APPROVED';
 select x into strict m from jsonb_array_elements(snapshot->'members') x where x->>'uid'=legacy_uid_input;
 if m->>'clubId' is distinct from c->>'id' or m->>'role' is distinct from 'OWNER' or m->>'status' is distinct from 'APPROVED' or coalesce(m->>'playerOnly','false')<>'false'
 or (select count(*) from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input)<>1
 or (select count(*) from jsonb_array_elements(snapshot->'members') x where x->>'clubId'=c->>'id')<>1 then raise exception 'RECOVERY_SCOPE_CHANGED';end if;
 club_id_input:=md5('gasbola:regular:club:'||(c->>'id'))::uuid;
 player_id_input:=md5('gasbola:regular:player:'||(m->>'id'))::uuid;
 membership_id_input:=md5('gasbola:regular:membership:'||(m->>'id'))::uuid;
 perform 1 from public.clubs where id=club_id_input and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_CLUB_MISSING';end if;
 if not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='club' and legacy_id=c->>'id' and target_id=club_id_input)
 or not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='player' and legacy_id=m->>'id' and target_id=player_id_input) then raise exception 'RECOVERY_MAPPING_MISSING';end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and legacy_id=legacy_uid_input and target_id=actor)
 and exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and legacy_id=m->>'id' and target_id=membership_id_input)
 and exists(select 1 from public.club_memberships where id=membership_id_input and club_id=club_id_input and user_id=actor)
 and exists(select 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id=membership_id_input) then return;end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and (legacy_id=legacy_uid_input or target_id=actor))
 or exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and (legacy_id=m->>'id' or target_id=membership_id_input))
 or exists(select 1 from public.club_memberships where club_id=club_id_input)
 or not exists(select 1 from public.clubs where id=club_id_input and admission_mode='CLOSED' and not public_showcase)
 then raise exception 'RECOVERY_CONFLICT';end if;
 perform 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id is null and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_PLAYER_CONFLICT';end if;
 insert into public.club_memberships(id,club_id,user_id,role,status) values(membership_id_input,club_id_input,actor,'OWNER','APPROVED');
 update public.club_players set membership_id=membership_id_input,revision=revision+1 where id=player_id_input and club_id=club_id_input;
 insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values
 ('regular','account',legacy_uid_input,actor),('regular','membership',m->>'id',membership_id_input);
 -- Keep admission and public showcase closed until the owner makes a separate decision.
end; raise exception 'WRONG_ACCOUNT_ACCEPTED';exception when insufficient_privilege then null;end;end $test$;
select set_config('gasbola.recovery.auth_uid','19000000-0000-4000-8000-000000000061',true);
do $gasbola$
declare legacy_uid_input text:=current_setting('gasbola.recovery.legacy_uid');
 actor uuid:=current_setting('gasbola.recovery.auth_uid')::uuid;
 reservation gasbola_private.legacy_account_reservations%rowtype;
 snapshot jsonb; raw text; digest text; c jsonb; m jsonb; club_id_input uuid; player_id_input uuid; membership_id_input uuid;
begin
 select r.* into strict reservation from gasbola_private.legacy_account_reservations r join gasbola_private.migration_batches b on b.id=r.source_batch_id
 where r.legacy_uid=legacy_uid_input and not r.link_enabled and not r.demo_eligible and b.source_namespace='regular' and b.status='RECONCILED' for update of r;
 if (select count(*) from auth.identities where user_id=actor and provider='google')<>1 or not exists(
  select 1 from auth.identities i join auth.users u on u.id=i.user_id where i.user_id=actor and i.provider='google' and i.provider_id=i.identity_data->>'sub'
  and i.identity_data->>'email_verified'='true' and u.email_confirmed_at is not null and not u.is_anonymous and sha256(convert_to(i.provider_id,'UTF8'))=reservation.google_subject_sha256
 ) then raise exception 'RECOVERY_IDENTITY_MISMATCH' using errcode='42501'; end if;
 select s.raw_snapshot,b.source_sha256 into strict raw,digest from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id where s.batch_id=reservation.source_batch_id and s.source_namespace='regular';
 if encode(sha256(convert_to(raw,'UTF8')),'hex')<>digest then raise exception 'RECOVERY_SNAPSHOT_CHANGED';end if;
 snapshot:=raw::jsonb;
 if exists(select 1 from jsonb_array_elements(snapshot->'profiles') x where x->>'uid'=legacy_uid_input) then raise exception 'RECOVERY_PROFILE_REVIEW';end if;
 select x into strict c from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input and x->>'status'='APPROVED';
 select x into strict m from jsonb_array_elements(snapshot->'members') x where x->>'uid'=legacy_uid_input;
 if m->>'clubId' is distinct from c->>'id' or m->>'role' is distinct from 'OWNER' or m->>'status' is distinct from 'APPROVED' or coalesce(m->>'playerOnly','false')<>'false'
 or (select count(*) from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input)<>1
 or (select count(*) from jsonb_array_elements(snapshot->'members') x where x->>'clubId'=c->>'id')<>1 then raise exception 'RECOVERY_SCOPE_CHANGED';end if;
 club_id_input:=md5('gasbola:regular:club:'||(c->>'id'))::uuid;
 player_id_input:=md5('gasbola:regular:player:'||(m->>'id'))::uuid;
 membership_id_input:=md5('gasbola:regular:membership:'||(m->>'id'))::uuid;
 perform 1 from public.clubs where id=club_id_input and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_CLUB_MISSING';end if;
 if not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='club' and legacy_id=c->>'id' and target_id=club_id_input)
 or not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='player' and legacy_id=m->>'id' and target_id=player_id_input) then raise exception 'RECOVERY_MAPPING_MISSING';end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and legacy_id=legacy_uid_input and target_id=actor)
 and exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and legacy_id=m->>'id' and target_id=membership_id_input)
 and exists(select 1 from public.club_memberships where id=membership_id_input and club_id=club_id_input and user_id=actor)
 and exists(select 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id=membership_id_input) then return;end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and (legacy_id=legacy_uid_input or target_id=actor))
 or exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and (legacy_id=m->>'id' or target_id=membership_id_input))
 or exists(select 1 from public.club_memberships where club_id=club_id_input)
 or not exists(select 1 from public.clubs where id=club_id_input and admission_mode='CLOSED' and not public_showcase)
 then raise exception 'RECOVERY_CONFLICT';end if;
 perform 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id is null and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_PLAYER_CONFLICT';end if;
 insert into public.club_memberships(id,club_id,user_id,role,status) values(membership_id_input,club_id_input,actor,'OWNER','APPROVED');
 update public.club_players set membership_id=membership_id_input,revision=revision+1 where id=player_id_input and club_id=club_id_input;
 insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values
 ('regular','account',legacy_uid_input,actor),('regular','membership',m->>'id',membership_id_input);
 -- Keep admission and public showcase closed until the owner makes a separate decision.
end $gasbola$;
do $gasbola$
declare legacy_uid_input text:=current_setting('gasbola.recovery.legacy_uid');
 actor uuid:=current_setting('gasbola.recovery.auth_uid')::uuid;
 reservation gasbola_private.legacy_account_reservations%rowtype;
 snapshot jsonb; raw text; digest text; c jsonb; m jsonb; club_id_input uuid; player_id_input uuid; membership_id_input uuid;
begin
 select r.* into strict reservation from gasbola_private.legacy_account_reservations r join gasbola_private.migration_batches b on b.id=r.source_batch_id
 where r.legacy_uid=legacy_uid_input and not r.link_enabled and not r.demo_eligible and b.source_namespace='regular' and b.status='RECONCILED' for update of r;
 if (select count(*) from auth.identities where user_id=actor and provider='google')<>1 or not exists(
  select 1 from auth.identities i join auth.users u on u.id=i.user_id where i.user_id=actor and i.provider='google' and i.provider_id=i.identity_data->>'sub'
  and i.identity_data->>'email_verified'='true' and u.email_confirmed_at is not null and not u.is_anonymous and sha256(convert_to(i.provider_id,'UTF8'))=reservation.google_subject_sha256
 ) then raise exception 'RECOVERY_IDENTITY_MISMATCH' using errcode='42501'; end if;
 select s.raw_snapshot,b.source_sha256 into strict raw,digest from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id where s.batch_id=reservation.source_batch_id and s.source_namespace='regular';
 if encode(sha256(convert_to(raw,'UTF8')),'hex')<>digest then raise exception 'RECOVERY_SNAPSHOT_CHANGED';end if;
 snapshot:=raw::jsonb;
 if exists(select 1 from jsonb_array_elements(snapshot->'profiles') x where x->>'uid'=legacy_uid_input) then raise exception 'RECOVERY_PROFILE_REVIEW';end if;
 select x into strict c from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input and x->>'status'='APPROVED';
 select x into strict m from jsonb_array_elements(snapshot->'members') x where x->>'uid'=legacy_uid_input;
 if m->>'clubId' is distinct from c->>'id' or m->>'role' is distinct from 'OWNER' or m->>'status' is distinct from 'APPROVED' or coalesce(m->>'playerOnly','false')<>'false'
 or (select count(*) from jsonb_array_elements(snapshot->'clubs') x where x->>'requestedBy'=legacy_uid_input)<>1
 or (select count(*) from jsonb_array_elements(snapshot->'members') x where x->>'clubId'=c->>'id')<>1 then raise exception 'RECOVERY_SCOPE_CHANGED';end if;
 club_id_input:=md5('gasbola:regular:club:'||(c->>'id'))::uuid;
 player_id_input:=md5('gasbola:regular:player:'||(m->>'id'))::uuid;
 membership_id_input:=md5('gasbola:regular:membership:'||(m->>'id'))::uuid;
 perform 1 from public.clubs where id=club_id_input and workspace_kind='REGULAR' and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_CLUB_MISSING';end if;
 if not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='club' and legacy_id=c->>'id' and target_id=club_id_input)
 or not exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='player' and legacy_id=m->>'id' and target_id=player_id_input) then raise exception 'RECOVERY_MAPPING_MISSING';end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and legacy_id=legacy_uid_input and target_id=actor)
 and exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and legacy_id=m->>'id' and target_id=membership_id_input)
 and exists(select 1 from public.club_memberships where id=membership_id_input and club_id=club_id_input and user_id=actor)
 and exists(select 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id=membership_id_input) then return;end if;
 if exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='account' and (legacy_id=legacy_uid_input or target_id=actor))
 or exists(select 1 from gasbola_private.legacy_identity_map where source_namespace='regular' and entity_type='membership' and (legacy_id=m->>'id' or target_id=membership_id_input))
 or exists(select 1 from public.club_memberships where club_id=club_id_input)
 or not exists(select 1 from public.clubs where id=club_id_input and admission_mode='CLOSED' and not public_showcase)
 then raise exception 'RECOVERY_CONFLICT';end if;
 perform 1 from public.club_players where id=player_id_input and club_id=club_id_input and membership_id is null and status='APPROVED' for update;
 if not found then raise exception 'RECOVERY_PLAYER_CONFLICT';end if;
 insert into public.club_memberships(id,club_id,user_id,role,status) values(membership_id_input,club_id_input,actor,'OWNER','APPROVED');
 update public.club_players set membership_id=membership_id_input,revision=revision+1 where id=player_id_input and club_id=club_id_input;
 insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values
 ('regular','account',legacy_uid_input,actor),('regular','membership',m->>'id',membership_id_input);
 -- Keep admission and public showcase closed until the owner makes a separate decision.
end $gasbola$;
do $$ begin if (select count(*) from public.club_memberships where club_id=md5('gasbola:regular:club:deferred-club-test')::uuid and user_id='19000000-0000-4000-8000-000000000061' and role='OWNER' and status='APPROVED')<>1 or (select count(*) from public.club_players where club_id=md5('gasbola:regular:club:deferred-club-test')::uuid)<>1 or not exists(select 1 from public.club_players where id=md5('gasbola:regular:player:deferred-member-test')::uuid and membership_id=md5('gasbola:regular:membership:deferred-member-test')::uuid and revision=1) then raise exception 'RECOVERY_FAILED';end if;end $$;
select 'PASS: deferred owner restored exactly once' as result;
rollback;