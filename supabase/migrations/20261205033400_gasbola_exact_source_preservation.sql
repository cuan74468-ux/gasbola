-- Exact original state retention for migration, not a live workspace or independent backup.
create table gasbola_private.legacy_source_snapshots(
 batch_id uuid primary key,source_namespace text not null,source_revision bigint not null,
 raw_snapshot text not null check(char_length(raw_snapshot)<=600000 and octet_length(raw_snapshot)<=2400000),
 preserved_at timestamptz not null default now(),
 foreign key(batch_id,source_namespace,source_revision) references gasbola_private.migration_batches(id,source_namespace,source_revision) on delete restrict
);
alter table gasbola_private.legacy_source_snapshots enable row level security;
revoke all on gasbola_private.legacy_source_snapshots from public,anon,authenticated,service_role;
create trigger legacy_source_snapshot_immutable before update or delete on gasbola_private.legacy_source_snapshots for each row execute function gasbola_private.legacy_history_immutable();
create function gasbola_private.preserve_legacy_source(p_batch uuid,p_raw text) returns jsonb
language plpgsql set search_path='' as $$
declare b gasbola_private.migration_batches%rowtype; s jsonb; v text;
begin
 if p_raw is null or char_length(p_raw)>600000 or octet_length(p_raw)>2400000 then raise exception 'INVALID_SNAPSHOT' using errcode='22023';end if;
 select * into b from gasbola_private.migration_batches where id=p_batch for update;
 if not found then raise exception 'BATCH_NOT_FOUND' using errcode='22023';end if;
 if encode(sha256(convert_to(p_raw,'UTF8')),'hex')<>b.source_sha256 then raise exception 'SNAPSHOT_HASH_MISMATCH' using errcode='22023';end if;
 s:=p_raw::jsonb;
 if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'rev') is distinct from 'number' or coalesce(s->>'rev','') !~ '^[0-9]{1,16}$' or (s->>'rev')::bigint<>b.source_revision then raise exception 'INVALID_SNAPSHOT' using errcode='22023';end if;
 if exists(select 1 from unnest(array['profiles','clubs','members','requests','seasons','days','attendance','comps','cycles','dues','cash','audit','receipts','sparring','guests']) k where jsonb_typeof(s->k) is distinct from 'array') then raise exception 'INVALID_SNAPSHOT' using errcode='22023';end if;
 select raw_snapshot into v from gasbola_private.legacy_source_snapshots where batch_id=p_batch;
 if found then
  if v is distinct from p_raw then raise exception 'SOURCE_SNAPSHOT_CONFLICT' using errcode='55000';end if;
 else
  if b.status not in ('PLANNED','VALIDATED') then raise exception 'BATCH_NOT_ARCHIVABLE' using errcode='55000';end if;
  insert into gasbola_private.legacy_source_snapshots(batch_id,source_namespace,source_revision,raw_snapshot) values(b.id,b.source_namespace,b.source_revision,p_raw);
 end if;
 return jsonb_build_object('namespace',b.source_namespace,'revision',b.source_revision,'sha256',b.source_sha256,'bytes',octet_length(p_raw),'preserved',true,'importAuthorized',false);
end $$;
revoke all on function gasbola_private.preserve_legacy_source(uuid,text) from public,anon,authenticated,service_role;
-- Once archived, the batch's source identity cannot be rewritten; status transitions remain available.
create function gasbola_private.guard_preserved_batch() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from gasbola_private.legacy_source_snapshots where batch_id=old.id) and (new.id,new.source_namespace,new.source_revision,new.source_sha256,new.created_at) is distinct from (old.id,old.source_namespace,old.source_revision,old.source_sha256,old.created_at) then raise exception 'SOURCE_BATCH_IMMUTABLE' using errcode='55000';end if;
 return new;
end $$;
revoke all on function gasbola_private.guard_preserved_batch() from public,anon,authenticated,service_role;
create trigger guard_preserved_batch before update on gasbola_private.migration_batches for each row execute function gasbola_private.guard_preserved_batch();
