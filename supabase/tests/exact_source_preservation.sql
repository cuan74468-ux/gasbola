begin;
do $$ declare s text:='{"rev":4, "profiles":[],"clubs":[{"futureField":{"label":"as-is"}}],"members":[],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}'; b uuid; r jsonb;
begin
 insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values('regular',4,encode(sha256(convert_to(s,'UTF8')),'hex'),'PLANNED') returning id into b;
 r:=gasbola_private.preserve_legacy_source(b,s);
 if not (r->>'preserved')::boolean or (r->>'importAuthorized')::boolean or (select raw_snapshot from gasbola_private.legacy_source_snapshots where batch_id=b) is distinct from s or gasbola_private.preserve_legacy_source(b,s) is distinct from r then raise exception 'SOURCE_REPLAY';end if;
 begin perform gasbola_private.preserve_legacy_source(b,s||' ');raise exception 'HASH_BYPASS';exception when invalid_parameter_value then if sqlerrm<>'SNAPSHOT_HASH_MISMATCH' then raise;end if;end;
 begin update gasbola_private.legacy_source_snapshots set raw_snapshot='{}' where batch_id=b;raise exception 'SNAPSHOT_MUTATION';exception when object_not_in_prerequisite_state then if sqlerrm<>'LEGACY_HISTORY_IMMUTABLE' then raise;end if;end;
 begin update gasbola_private.migration_batches set source_sha256=repeat('a',64) where id=b;raise exception 'BATCH_MUTATION';exception when object_not_in_prerequisite_state then if sqlerrm<>'SOURCE_BATCH_IMMUTABLE' then raise;end if;end;
 update gasbola_private.migration_batches set status='VALIDATED' where id=b;
 if gasbola_private.preserve_legacy_source(b,s) is distinct from r then raise exception 'STATUS_REPLAY';end if;
 if has_function_privilege('authenticated','gasbola_private.preserve_legacy_source(uuid,text)','EXECUTE') or has_function_privilege('service_role','gasbola_private.preserve_legacy_source(uuid,text)','EXECUTE') then raise exception 'EXPOSED';end if;
end $$;
set local role authenticated;
do $$begin
 begin perform 1 from gasbola_private.legacy_source_snapshots;raise exception 'DIRECT_READ';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS: exact private source snapshot retention and batch integrity' result;
rollback;