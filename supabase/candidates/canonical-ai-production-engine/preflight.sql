-- Read-only readiness probe. Run before installing any AI SQL or after deployment.
-- Never reports credentials, account names, club data or user content.
SELECT current_database() AS database,
 to_regclass('gasbola_private.integration_provider_policy') IS NOT NULL AS integration_control_installed,
 to_regclass('gasbola_private.platform_admins') IS NOT NULL AS admin_table_installed,
 to_regclass('gasbola_private.ai_execution_policy') IS NOT NULL AS ai_policy_installed,
 to_regclass('gasbola_private.ai_gateway_jobs') IS NOT NULL AS ai_ledger_installed,
 to_regprocedure('public.get_ai_gateway_control()') IS NOT NULL AS ai_control_rpc,
 to_regprocedure('public.list_my_ai_gateway_jobs(text,uuid,integer)') IS NOT NULL AS ai_history_rpc,
 to_regprocedure('public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer,integer)') IS NOT NULL AS ai_reserve_rpc,
 to_regprocedure('public.claim_ai_gateway_job(uuid,uuid,text)') IS NOT NULL AS ai_claim_rpc,
 to_regprocedure('public.settle_ai_gateway_job(uuid,uuid,text,jsonb)') IS NOT NULL AS ai_settle_rpc;
-- If all AI objects are present, separately run:
-- SELECT enabled,provider_id,revision FROM gasbola_private.ai_execution_policy WHERE singleton;
-- Must return enabled=false before any separately approved paid pilot.
-- SELECT count(*) FROM gasbola_private.ai_gateway_jobs;
-- Do not rollback destructively if policy or job history exists.
