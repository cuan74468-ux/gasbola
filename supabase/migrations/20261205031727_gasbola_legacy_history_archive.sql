-- Legacy audit/receipt retention, isolated from active transaction ledgers.
alter table gasbola_private.migration_batches add constraint migration_batch_history_identity unique(id,source_namespace,source_revision);
create table gasbola_private.legacy_history_archive(
 batch_id uuid not null,source_namespace text not null,source_revision bigint not null,
 record_kind text not null check(record_kind in ('AUDIT','RECEIPT')),
 source_ordinal integer not null check(source_ordinal>0),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=600000),
 archived_at timestamptz not null default now(),
 primary key(batch_id,record_kind,source_ordinal),
 foreign key(batch_id,source_namespace,source_revision) references gasbola_private.migration_batches(id,source_namespace,source_revision) on delete restrict,
 check(jsonb_typeof(payload->'uid') is not distinct from 'string' and char_length(btrim(payload->>'uid')) between 1 and 256),
 check(case when record_kind='AUDIT' then jsonb_typeof(payload->'at') is not distinct from 'string' and jsonb_typeof(payload->'action') is not distinct from 'string' and char_length(btrim(payload->>'at'))>0 and char_length(btrim(payload->>'action'))>0
 else jsonb_typeof(payload->'id') is not distinct from 'string' and jsonb_typeof(payload->'digest') is not distinct from 'string' and char_length(btrim(payload->>'id')) between 1 and 256 and char_length(btrim(payload->>'digest')) between 1 and 1024 end)
);
create unique index legacy_history_receipt_identity on gasbola_private.legacy_history_archive(batch_id,(payload->>'uid'),(payload->>'id')) where record_kind='RECEIPT';
alter table gasbola_private.legacy_history_archive enable row level security;
revoke all on gasbola_private.legacy_history_archive from public,anon,authenticated,service_role;
create function gasbola_private.legacy_history_immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'LEGACY_HISTORY_IMMUTABLE' using errcode='55000';end $$;
revoke all on function gasbola_private.legacy_history_immutable() from public,anon,authenticated,service_role;
create trigger legacy_history_immutable before update or delete on gasbola_private.legacy_history_archive for each row execute function gasbola_private.legacy_history_immutable();

-- Internal migration operator only. This function does not import active entities,
-- enable account links, create financial events, or authorize cutover.
create function gasbola_private.archive_legacy_history(p_batch uuid,p_snapshot text) returns jsonb
language plpgsql set search_path='' as $$
declare b gasbola_private.migration_batches%rowtype; s jsonb; a jsonb; r jsonb; audit_count integer; receipt_count integer; matched integer; unmatched integer; inserted integer;
begin
 if p_snapshot is null or char_length(p_snapshot)>600000 or octet_length(p_snapshot)>2400000 then raise exception 'INVALID_SNAPSHOT' using errcode='22023';end if;
 select * into b from gasbola_private.migration_batches where id=p_batch for update;
 if not found then raise exception 'BATCH_NOT_FOUND' using errcode='22023';end if;
 if encode(sha256(convert_to(p_snapshot,'UTF8')),'hex')<>b.source_sha256 then raise exception 'SNAPSHOT_HASH_MISMATCH' using errcode='22023';end if;
 s:=p_snapshot::jsonb;a:=s->'audit';r:=s->'receipts';
 if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'rev') is distinct from 'number' or coalesce(s->>'rev','') !~ '^[0-9]{1,16}$' or (s->>'rev')::bigint<>b.source_revision or jsonb_typeof(a) is distinct from 'array' or jsonb_typeof(r) is distinct from 'array' then raise exception 'INVALID_SNAPSHOT' using errcode='22023';end if;
 audit_count:=jsonb_array_length(a);receipt_count:=jsonb_array_length(r);
 if exists(select 1 from jsonb_array_elements(r) x group by x->>'uid',x->>'id' having count(*)>1) then raise exception 'DUPLICATE_LEGACY_RECEIPT' using errcode='22023';end if;
 -- Compare complete ordered payloads before accepting a replay.
 select count(*) into inserted from gasbola_private.legacy_history_archive where batch_id=p_batch;
 if inserted=0 then
  if b.status not in ('PLANNED','VALIDATED') then raise exception 'BATCH_NOT_ARCHIVABLE' using errcode='55000';end if;
  insert into gasbola_private.legacy_history_archive(batch_id,source_namespace,source_revision,record_kind,source_ordinal,payload)
   select b.id,b.source_namespace,b.source_revision,'AUDIT',x.ordinality::integer,x.value from jsonb_array_elements(a) with ordinality x
   union all select b.id,b.source_namespace,b.source_revision,'RECEIPT',x.ordinality::integer,x.value from jsonb_array_elements(r) with ordinality x;
 end if;
 if coalesce((select jsonb_agg(payload order by source_ordinal) from gasbola_private.legacy_history_archive where batch_id=p_batch and record_kind='AUDIT'),'[]'::jsonb) is distinct from a
 or coalesce((select jsonb_agg(payload order by source_ordinal) from gasbola_private.legacy_history_archive where batch_id=p_batch and record_kind='RECEIPT'),'[]'::jsonb) is distinct from r then raise exception 'LEGACY_HISTORY_RECONCILIATION' using errcode='55000';end if;
 select count(*) filter(where exists(select 1 from jsonb_array_elements(r) y where y->>'uid'=x->>'uid' and y->>'id'=x->>'requestId')),count(*) filter(where not exists(select 1 from jsonb_array_elements(r) y where y->>'uid'=x->>'uid' and y->>'id'=x->>'requestId')) into matched,unmatched from jsonb_array_elements(a) x where jsonb_typeof(x->'requestId')='string';
 return jsonb_build_object('namespace',b.source_namespace,'sourceRevision',b.source_revision,'auditCount',audit_count,'receiptCount',receipt_count,'auditRequestMatches',matched,'auditRequestWithoutReceipt',unmatched,'activeLedgerWrites',false,'importAuthorized',false);
end $$;
revoke all on function gasbola_private.archive_legacy_history(uuid,text) from public,anon,authenticated,service_role;
