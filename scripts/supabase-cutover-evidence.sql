-- Read-only cutover evidence. No grants, mutations, or source secrets.
-- Execute against the existing destination; a passing result is not source-freeze/restore evidence.
select jsonb_build_object(
 'reconciled_batches',(select count(*) from gasbola_private.migration_batches where status='RECONCILED'),
 'source_snapshots',(select count(*) from gasbola_private.legacy_source_snapshots),
 'identity_mappings',(select count(*) from gasbola_private.legacy_identity_map),
 'history_records',(select count(*) from gasbola_private.legacy_history_archive),
 'auth_users',(select count(*) from auth.users),
 'profiles',(select count(*) from public.profiles),
 'public_tables_without_rls',(select count(*) from pg_tables where schemaname='public' and not rowsecurity),
 'anonymous_public_rpc',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('anon',p.oid,'EXECUTE')),
 'authenticated_direct_write_tables',(select count(*) from pg_tables where schemaname='public' and (has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'INSERT') or has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'UPDATE') or has_table_privilege('authenticated',format('%I.%I',schemaname,tablename),'DELETE'))),
 'extension_installed',exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='write_original_extension'),
 'receipt_recovery_installed',to_regprocedure('public.get_original_request_status(uuid)') is not null,
 'identity_receipts',(select count(*) from gasbola_private.identity_requests),
 'operational_receipts',(select count(*) from gasbola_private.attendance_requests),
 'finance_receipts',(select count(*) from gasbola_private.finance_requests)
) as cutover_evidence;
