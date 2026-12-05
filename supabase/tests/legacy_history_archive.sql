begin;
do $$ declare s text:='{"rev":4,"audit":[{"uid":"legacy-test","at":"2026-01-01T10:00:00Z","action":"test","requestId":"r1","reason":"Original detail"},{"uid":"legacy-test","at":"2026-01-01T10:01:00Z","action":"system"}],"receipts":[{"uid":"legacy-test","id":"r1","digest":"original-test-digest"}]}'; d text:='{"rev":2,"audit":[{"uid":"demo-test","at":"2026-01-01T10:00:00Z","action":"demo","requestId":"missing"}],"receipts":[]}'; a uuid; b uuid; o jsonb;
begin
 insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values('regular',4,encode(sha256(convert_to(s,'UTF8')),'hex'),'PLANNED') returning id into a;
 insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values('demo',2,encode(sha256(convert_to(d,'UTF8')),'hex'),'PLANNED') returning id into b;
 o:=gasbola_private.archive_legacy_history(a,s);
 if o->>'auditCount'<>'2' or o->>'receiptCount'<>'1' or o->>'auditRequestMatches'<>'1' or (o->>'importAuthorized')::boolean or gasbola_private.archive_legacy_history(a,s) is distinct from o then raise exception 'ARCHIVE_REPLAY';end if;
 o:=gasbola_private.archive_legacy_history(b,d);
 if o->>'auditCount'<>'1' or o->>'auditRequestWithoutReceipt'<>'1' or (select count(*) from gasbola_private.legacy_history_archive where batch_id=b and source_namespace='demo')<>1 then raise exception 'DEMO_ARCHIVE';end if;
 begin perform gasbola_private.archive_legacy_history(a,d);raise exception 'HASH_BYPASS';exception when invalid_parameter_value then if sqlerrm<>'SNAPSHOT_HASH_MISMATCH' then raise;end if;end;
 begin update gasbola_private.legacy_history_archive set payload='{}' where batch_id=a;raise exception 'MUTATION';exception when object_not_in_prerequisite_state then if sqlerrm<>'LEGACY_HISTORY_IMMUTABLE' then raise;end if;end;
 begin insert into gasbola_private.legacy_history_archive(batch_id,source_namespace,source_revision,record_kind,source_ordinal,payload) values(a,'demo',4,'AUDIT',3,'{"uid":"legacy-test","at":"2026-01-01","action":"bad"}');raise exception 'CROSS_NAMESPACE';exception when foreign_key_violation then null;end;
 begin insert into gasbola_private.legacy_history_archive(batch_id,source_namespace,source_revision,record_kind,source_ordinal,payload) values(a,'regular',4,'RECEIPT',2,'{"uid":"legacy-test","id":"r1","digest":"changed"}');raise exception 'DUPLICATE_RECEIPT';exception when unique_violation then null;end;
 if exists(select 1 from gasbola_private.legacy_identity_map) or exists(select 1 from gasbola_private.legacy_account_reservations) or exists(select 1 from public.club_cash_entries) or exists(select 1 from gasbola_private.paid_mabar_payment_events) then raise exception 'UNEXPECTED_SIDE_EFFECT';end if;
 if has_function_privilege('authenticated','gasbola_private.archive_legacy_history(uuid,text)','EXECUTE') or has_function_privilege('service_role','gasbola_private.archive_legacy_history(uuid,text)','EXECUTE') then raise exception 'ARCHIVE_RPC_EXPOSED';end if;
end $$;
set local role authenticated;
do $$begin
 begin perform 1 from gasbola_private.legacy_history_archive;raise exception 'DIRECT_READ';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS: private legacy audit receipt archive and isolation' result;
rollback;