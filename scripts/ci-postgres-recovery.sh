#!/usr/bin/env bash
set -euo pipefail
container="${1:?PostgreSQL CI container ID required}"
db=gasbola_atomic_game_ci
run_sql() { docker exec -i "$container" psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
atomic=supabase/candidates/f01-atomic-internal-game
journal=supabase/candidates/f01-server-recovery
run_sql < "supabase/migrations/20261206112108_gasbola_f01_atomic_operations_and_receipt_status.sql"
run_sql < "$journal/apply.sql"
run_sql < "$journal/test.sql"
node scripts/journal-sporting-positive-ci.cjs | run_sql
run_sql < "$journal/rollback.sql"
run_sql < "$journal/apply.sql"
run_sql < "$journal/test.sql"
run_sql < "$journal/rollback.sql"
cmp "$journal/apply.sql" "supabase/migrations/20261206115539_gasbola_f01_server_recovery_journal.sql"
cmp "$journal/rollback.sql" "supabase/rollback/20261206115539_gasbola_f01_server_recovery_journal_rollback.sql"
run_sql < "supabase/migrations/20261206115539_gasbola_f01_server_recovery_journal.sql"
run_sql < "$journal/test.sql"
node scripts/journal-sporting-positive-ci.cjs | run_sql
run_sql < "supabase/rollback/20261206115539_gasbola_f01_server_recovery_journal_rollback.sql"
echo 'Applied journal migration and rollback passed'
run_sql < "$journal/apply.sql"
onboarding=supabase/candidates/canonical-club-onboarding
cmp "$onboarding/apply.sql" "supabase/migrations/20261206133741_gasbola_canonical_club_onboarding.sql"
cmp "$onboarding/rollback.sql" "supabase/rollback/20261206133741_gasbola_canonical_club_onboarding_rollback.sql"
run_sql < "supabase/migrations/20261206133741_gasbola_canonical_club_onboarding.sql"
run_sql < "$onboarding/test.sql"
cmp supabase/candidates/canonical-build-first/apply.sql supabase/migrations/20261209000353_gasbola_canonical_build_first.sql
cmp supabase/candidates/canonical-build-first/rollback.sql supabase/rollback/20261209000353_gasbola_canonical_build_first_rollback.sql
run_sql < supabase/migrations/20261209000353_gasbola_canonical_build_first.sql
run_sql < supabase/candidates/canonical-build-first/test.sql
# Preserve the existing owner restriction when a future SUSPENDED state is introduced.
owner_guard=supabase/candidates/canonical-suspension-owner-guard
cmp "$owner_guard/apply.sql" supabase/migrations/20261210123846_gasbola_canonical_suspension_owner_guard.sql
cmp "$owner_guard/rollback.sql" supabase/rollback/20261210123846_gasbola_canonical_suspension_owner_guard_rollback.sql
owner_acl="$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure")"
run_sql < supabase/migrations/20261210123846_gasbola_canonical_suspension_owner_guard.sql
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure")" == "$owner_acl" ]]
test "$(grep -cx 'ROLLBACK;' supabase/candidates/canonical-build-first/test.sql)" = 1
awk -v assertions="$owner_guard/existing-build-first-assertions.sql" '/^ROLLBACK;$/ { while ((getline line < assertions) > 0) print line; close(assertions) } {print}' supabase/candidates/canonical-build-first/test.sql | run_sql
run_sql < supabase/rollback/20261210123846_gasbola_canonical_suspension_owner_guard_rollback.sql
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.request_club(uuid,uuid,text,text,text,text,integer,text,text,text)'::regprocedure")" == "$owner_acl" ]]
run_sql < supabase/rollback/20261209000353_gasbola_canonical_build_first_rollback.sql
run_sql < "$onboarding/test.sql"
demo_guard=supabase/candidates/go-live-demo-guard
cmp "$demo_guard/apply.sql" "supabase/migrations/20261206145600_gasbola_go_live_demo_guard.sql"
cmp "$demo_guard/rollback.sql" "supabase/rollback/20261206145600_gasbola_go_live_demo_guard_rollback.sql"
run_sql < "supabase/migrations/20261206145600_gasbola_go_live_demo_guard.sql"
run_sql < "$demo_guard/test.sql"
direct_guard=supabase/candidates/go-live-direct-write-guard
cmp "$direct_guard/apply.sql" "supabase/migrations/20261206230919_gasbola_go_live_direct_write_guard.sql"
cmp "$direct_guard/rollback.sql" "supabase/rollback/20261206230919_gasbola_go_live_direct_write_guard_rollback.sql"
run_sql < "supabase/migrations/20261206230919_gasbola_go_live_direct_write_guard.sql"
run_sql < "$direct_guard/test.sql"
integration=supabase/candidates/canonical-integration-control
cmp "$integration/apply.sql" supabase/migrations/20261207033608_gasbola_canonical_integration_control.sql
cmp "$integration/rollback.sql" supabase/rollback/20261207033608_gasbola_canonical_integration_control_rollback.sql
run_sql < supabase/migrations/20261207033608_gasbola_canonical_integration_control.sql
run_sql < "$integration/test.sql"
console=supabase/candidates/canonical-platform-console
ai=supabase/candidates/canonical-ai-production-engine
run_sql < "$ai/apply.sql"
run_sql < "$ai/test.sql"
preset=supabase/candidates/canonical-ai-default-setup
cmp "$preset/apply.sql" supabase/migrations/20261208123936_gasbola_canonical_ai_default_setup.sql
cmp "$preset/rollback.sql" supabase/rollback/20261208123936_gasbola_canonical_ai_default_setup_rollback.sql
run_sql < supabase/migrations/20261208123936_gasbola_canonical_ai_default_setup.sql
run_sql < "$preset/test.sql"
run_sql < supabase/rollback/20261208123936_gasbola_canonical_ai_default_setup_rollback.sql
run_sql < "$ai/rollback.sql"
run_sql < "$integration/test.sql"
run_sql < "$integration/rollback.sql"
run_sql < supabase/candidates/canonical-invitation/test.sql
run_sql < supabase/tests/club_finance_manual_ledger.sql
finance=supabase/candidates/canonical-finance-journal
cmp "$finance/apply.sql" supabase/migrations/20261207020915_gasbola_canonical_finance_journal.sql
run_sql < supabase/migrations/20261207020915_gasbola_canonical_finance_journal.sql
run_sql < "$finance/test.sql"
# Draft consolidated historical read: reuse the existing finance transaction.
lifecycle=supabase/candidates/canonical-club-lifecycle
run_sql < "$lifecycle/history-apply.sql"
test "$(grep -cx 'rollback;' "$finance/test.sql")" = 1
awk -v assertions="$lifecycle/history-existing-finance-assertions.sql" '/^rollback;$/ {while ((getline line < assertions)>0) print line; close(assertions)} {print}' "$finance/test.sql" | run_sql
run_sql -At -c "SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('public','get_suspended_club_history'),('gasbola_private','suspended_club_history'))" | grep -qx t
run_sql < "$lifecycle/history-rollback.sql"
run_sql -At -c "SELECT to_regprocedure('public.get_suspended_club_history(uuid,text,integer,integer)') IS NULL AND to_regprocedure('gasbola_private.suspended_club_history(uuid,text,integer,integer)') IS NULL" | grep -qx t
guest=supabase/candidates/canonical-open-mabar
cmp "$guest/apply.sql" supabase/migrations/20261207023738_gasbola_canonical_open_mabar_journal.sql
cmp "$guest/rollback.sql" supabase/rollback/20261207023738_gasbola_canonical_open_mabar_journal_rollback.sql
run_sql < supabase/migrations/20261207023738_gasbola_canonical_open_mabar_journal.sql
run_sql < "$guest/test.sql"
defaults=supabase/candidates/canonical-club-defaults
cmp "$defaults/apply.sql" supabase/migrations/20261207034725_gasbola_canonical_club_defaults.sql
cmp "$defaults/rollback.sql" supabase/rollback/20261207034725_gasbola_canonical_club_defaults_rollback.sql
run_sql < supabase/migrations/20261207034725_gasbola_canonical_club_defaults.sql
run_sql < "$defaults/test.sql"
bio=supabase/candidates/canonical-player-bio
cmp "$bio/apply.sql" supabase/migrations/20261207041057_gasbola_canonical_player_bio.sql
cmp "$bio/rollback.sql" supabase/rollback/20261207041057_gasbola_canonical_player_bio_rollback.sql
run_sql < supabase/migrations/20261207041057_gasbola_canonical_player_bio.sql
run_sql < "$bio/test.sql"
social=supabase/candidates/canonical-social-profiles
cmp "$social/apply.sql" supabase/migrations/20261207074316_gasbola_canonical_social_profiles.sql
cmp "$social/rollback.sql" supabase/rollback/20261207074316_gasbola_canonical_social_profiles_rollback.sql
run_sql < supabase/migrations/20261207074316_gasbola_canonical_social_profiles.sql
run_sql < "$social/test.sql"
# Verify actual production order and coexistence with the social journal.
cmp "$ai/apply.sql" supabase/migrations/20261207074340_gasbola_canonical_ai_production_engine.sql
cmp "$ai/rollback.sql" supabase/rollback/20261207074340_gasbola_canonical_ai_production_engine_rollback.sql
run_sql < "$integration/apply.sql"
run_sql < supabase/migrations/20261207074340_gasbola_canonical_ai_production_engine.sql
run_sql < "$ai/test.sql"
# Execute the suspension RPC against the full dependency schema while the installed AI migration is present.
suspension=supabase/candidates/canonical-platform-club-suspension
cmp "$suspension/apply.sql" supabase/migrations/20261210121122_gasbola_canonical_club_suspension_preflight_default_off.sql
cmp "$suspension/rollback.sql" supabase/rollback/20261210121122_gasbola_canonical_club_suspension_preflight_default_off_rollback.sql
run_sql < supabase/migrations/20261210121122_gasbola_canonical_club_suspension_preflight_default_off.sql
run_sql < "$suspension/verify.sql"
# Reuse the existing onboarding transaction; insert assertions before its sole final rollback.
test "$(grep -cx 'ROLLBACK;' "$onboarding/test.sql")" = 1
recovery_scope=supabase/candidates/canonical-suspension-recovery-scope
cmp "$recovery_scope/apply.sql" supabase/migrations/20261210134645_gasbola_canonical_suspension_recovery_scope.sql
cmp "$recovery_scope/rollback.sql" supabase/rollback/20261210134645_gasbola_canonical_suspension_recovery_scope_rollback.sql
preflight_acl="$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure")"
run_sql < supabase/migrations/20261210134645_gasbola_canonical_suspension_recovery_scope.sql
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure")" == "$preflight_acl" ]]
# Insert the assertion into the existing reserve/execute route, grant only within its rollback transaction.
test "$(grep -c '^ j:=public.matchday_recovery_execute(n,a);' "$onboarding/test.sql")" = 1
test "$(grep -cx 'SET LOCAL ROLE authenticated;' "$onboarding/test.sql")" = 1
awk -v assertions="$recovery_scope/existing-onboarding-assertions.sql" -v inline="$recovery_scope/existing-reservation-assertion.sql" '
 /^SET LOCAL ROLE authenticated;$/ {print "GRANT EXECUTE ON FUNCTION public.get_platform_club_suspension_preflight(uuid),gasbola_private.platform_club_suspension_preflight(uuid) TO authenticated;"}
 /^ j:=public.matchday_recovery_execute\(n,a\);/ {while ((getline line < inline)>0) print line; close(inline)}
 /^ROLLBACK;$/ {while ((getline line < assertions)>0) print line; close(assertions)}
 {print}' "$onboarding/test.sql" | run_sql
run_sql < "$suspension/verify.sql"
# Exercise the consolidated lifecycle in the same CI database with existing build-first actors.
run_sql < supabase/migrations/20261209000353_gasbola_canonical_build_first.sql
run_sql < supabase/migrations/20261210123846_gasbola_canonical_suspension_owner_guard.sql
recovery_acl="$(run_sql -At -c "SELECT string_agg(proname||':'||coalesce(proacl::text,''),',' ORDER BY proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('matchday_recovery_reserve','matchday_recovery_execute')")"
run_sql < "$lifecycle/recovery-lock-apply.sql"
[[ "$(run_sql -At -c "SELECT string_agg(proname||':'||coalesce(proacl::text,''),',' ORDER BY proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('matchday_recovery_reserve','matchday_recovery_execute')")" == "$recovery_acl" ]]
run_sql < "$lifecycle/history-apply.sql"
run_sql < "$lifecycle/transition-core.sql"
run_sql < "$lifecycle/write-fence-core-apply.sql"
# Two real sessions, no additional accounts, rows or database. Assert lock conflict and release.
lifecycle_lock_check() {
 local mode="$1" held_sql="$2" probe_sql="$3" pid ready=0
 run_sql -c "SET application_name='gb-lifecycle-gate-$mode'; BEGIN; SELECT $held_sql; SELECT pg_sleep(4); ROLLBACK;" &
 pid=$!
 for i in $(seq 1 60); do
  if [[ "$(run_sql -At -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-lifecycle-gate-$mode' AND wait_event='PgSleep'")" == 1 ]]; then ready=1; break; fi
  sleep 0.1
 done
 if [[ "$ready" != 1 ]]; then wait "$pid"; echo 'LIFECYCLE_LOCK_NOT_HELD'; return 1; fi
 if ! run_sql -At -c "SELECT $probe_sql" | grep -qx f; then wait "$pid"; echo 'LIFECYCLE_LOCK_CONFLICT_MISSED'; return 1; fi
 wait "$pid"
 run_sql -At -c "SELECT $probe_sql" | grep -qx t
}
lifecycle_lock_check shared 'pg_advisory_xact_lock_shared(20261210,1801)' 'pg_try_advisory_xact_lock(20261210,1801)'
lifecycle_lock_check exclusive 'pg_advisory_xact_lock(20261210,1801)' 'pg_try_advisory_xact_lock_shared(20261210,1801)'
echo 'LIFECYCLE_TWO_SESSION_LOCK_GATE_PASS'
test "$(grep -cx 'ROLLBACK;' supabase/candidates/canonical-build-first/test.sql)" = 1
# Replay exact existing console/admin/edit contracts inside the same build-first rollback transaction,
# solely to test the audit projection of the real transition receipts. No schema persists.
audit_setup_paths=(
 supabase/migrations/20261208121932_gasbola_canonical_platform_console_and_service_entitlement.sql
 supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql
 supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql
 "$lifecycle/audit-apply.sql"
)
for sql_file in "${audit_setup_paths[@]}"; do
 test "$(grep -cx 'BEGIN;' "$sql_file")" = 1
 test "$(grep -cx 'COMMIT;' "$sql_file")" = 1
done
{
 sed '/^ROLLBACK;$/d' supabase/candidates/canonical-build-first/test.sql
 for sql_file in "${audit_setup_paths[@]}"; do
  sed -e '/^BEGIN;$/d' -e '/^COMMIT;$/d' "$sql_file"
 done
 cat "$lifecycle/transition-existing-build-first-assertions.sql"
 printf '\nROLLBACK;\n'
} | run_sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_control(text,integer,integer)') IS NULL AND to_regclass('gasbola_private.platform_content_drafts') IS NULL" | grep -qx t
run_sql -At -c "SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('lifecycle_club_row_fence','lifecycle_club_root_fence')" | grep -qx t
run_sql < "$lifecycle/write-fence-core-rollback.sql"
run_sql -At -c "SELECT NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('aa_lifecycle_write_fence','aa_lifecycle_root_fence')) AND to_regprocedure('gasbola_private.lifecycle_club_row_fence()') IS NULL AND to_regprocedure('gasbola_private.lifecycle_club_root_fence()') IS NULL" | grep -qx t
# Reuse the exact row-fence function for the existing staged asset-module tests.
sed -n '/^CREATE FUNCTION gasbola_private.lifecycle_club_row_fence()/,/^REVOKE ALL ON FUNCTION gasbola_private.lifecycle_club_row_fence()/p' "$lifecycle/write-fence-core-apply.sql" | run_sql
asset_group() {
 local group="$1" file="$2"
 test "$(grep -Fxc -- "-- GROUP $group BEGIN" "$file")" = 1
 test "$(grep -Fxc -- "-- GROUP $group END" "$file")" = 1
 awk -v start="-- GROUP $group BEGIN" -v stop="-- GROUP $group END" '$0==start {on=1;next} $0==stop {exit} on {print}' "$file" | run_sql
}
asset_test() {
 local file="$1" rel="$2" club="$3"
 test "$(grep -ic '^rollback;run_sql -At -c "SELECT count(*)=4 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('public','transition_platform_club'),('gasbola_private','transition_platform_club'),('public','get_suspended_club_history'),('gasbola_private','suspended_club_history'))" | grep -qx t
run_sql < "$lifecycle/transition-core-rollback.sql"
run_sql < "$lifecycle/history-rollback.sql"
run_sql < "$lifecycle/recovery-lock-rollback.sql"
[[ "$(run_sql -At -c "SELECT string_agg(proname||':'||coalesce(proacl::text,''),',' ORDER BY proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('matchday_recovery_reserve','matchday_recovery_execute')")" == "$recovery_acl" ]]
run_sql -At -c "SELECT to_regprocedure('public.transition_platform_club(uuid,uuid,bigint,text,text)') IS NULL AND to_regprocedure('gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text)') IS NULL AND to_regprocedure('public.get_suspended_club_history(uuid,text,integer,integer)') IS NULL AND to_regprocedure('gasbola_private.suspended_club_history(uuid,text,integer,integer)') IS NULL" | grep -qx t
run_sql < supabase/rollback/20261210123846_gasbola_canonical_suspension_owner_guard_rollback.sql
run_sql < supabase/rollback/20261209000353_gasbola_canonical_build_first_rollback.sql
run_sql < supabase/rollback/20261210134645_gasbola_canonical_suspension_recovery_scope_rollback.sql
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure")" == "$preflight_acl" ]]
run_sql < "$suspension/verify.sql"
run_sql < supabase/rollback/20261210121122_gasbola_canonical_club_suspension_preflight_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_club_suspension_preflight(uuid)') IS NULL AND to_regprocedure('gasbola_private.platform_club_suspension_preflight(uuid)') IS NULL" | grep -qx t
run_sql < supabase/rollback/20261207074340_gasbola_canonical_ai_production_engine_rollback.sql
run_sql < "$integration/test.sql"
access=supabase/candidates/canonical-service-entitlement
media=supabase/candidates/canonical-identity-media
cmp "$media/apply.sql" supabase/migrations/20261207093623_gasbola_canonical_identity_media.sql
cmp "$media/rollback.sql" supabase/rollback/20261207093623_gasbola_canonical_identity_media_rollback.sql
run_sql < supabase/migrations/20261207093623_gasbola_canonical_identity_media.sql
asset_group identity "$lifecycle/write-fence-assets-apply.sql"
asset_test "$media/test.sql" gasbola_private.identity_media_slots 39600000-0000-4000-8000-000000000001
asset_group identity "$lifecycle/write-fence-assets-rollback.sql"
# Club cover candidate: isolated Storage metadata RLS, preserve baseline policies.
cover=supabase/candidates/canonical-club-cover
run_sql -c "INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES ('gasbola-media','gasbola-media',false,5242880,ARRAY['image/jpeg','image/png','image/webp']) ON CONFLICT (id) DO NOTHING"
baseline=$(run_sql -At -c "SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY policyname),'[]'::jsonb) FROM pg_policies p WHERE schemaname='storage' AND tablename='objects'")
cmp "$cover/apply.sql" supabase/migrations/20261209015751_gasbola_canonical_club_cover.sql
cmp "$cover/rollback.sql" supabase/rollback/20261209015751_gasbola_canonical_club_cover_rollback.sql
for attempt in 1 2; do
  run_sql < supabase/migrations/20261209015751_gasbola_canonical_club_cover.sql
  run_sql < "$cover/test.sql"
  run_sql < supabase/rollback/20261209015751_gasbola_canonical_club_cover_rollback.sql
  restored=$(run_sql -At -c "SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY policyname),'[]'::jsonb) FROM pg_policies p WHERE schemaname='storage' AND tablename='objects'")
  test "$baseline" = "$restored"
  run_sql -At -c "SELECT to_regprocedure('gasbola_private.club_cover_object_allowed(text,boolean)') IS NULL" | grep -qx t
done
draft=supabase/candidates/canonical-business-draft
cmp "$draft/apply.sql" supabase/migrations/20261207105150_gasbola_canonical_business_draft.sql
cmp "$draft/rollback.sql" supabase/rollback/20261207105150_gasbola_canonical_business_draft_rollback.sql
run_sql < supabase/migrations/20261207105150_gasbola_canonical_business_draft.sql
asset_group business "$lifecycle/write-fence-assets-apply.sql"
asset_test "$draft/test.sql" gasbola_private.club_business_drafts 39700000-0000-4000-8000-000000000001
commercial=supabase/candidates/canonical-commercial-details
cmp "$commercial/apply.sql" supabase/migrations/20261209061831_gasbola_canonical_commercial_details.sql
cmp "$commercial/rollback.sql" supabase/rollback/20261209061831_gasbola_canonical_commercial_details_rollback.sql
run_sql < supabase/migrations/20261209061831_gasbola_canonical_commercial_details.sql
asset_group commercial "$lifecycle/write-fence-assets-apply.sql"
asset_test "$commercial/test.sql" gasbola_private.club_business_drafts 39700000-0000-4000-8000-000000000001
asset_group commercial "$lifecycle/write-fence-assets-rollback.sql"
asset_group business "$lifecycle/write-fence-assets-rollback.sql"
run_sql < supabase/rollback/20261209061831_gasbola_canonical_commercial_details_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_club_commercial_details(uuid)') IS NULL" | grep -qx t
creative=supabase/candidates/canonical-creative-projects
cmp "$creative/apply.sql" supabase/migrations/20261208110201_canonical_creative_projects.sql
cmp "$creative/rollback.sql" supabase/rollback/20261208110201_canonical_creative_projects_rollback.sql
run_sql < supabase/migrations/20261208110201_canonical_creative_projects.sql
asset_group creative "$lifecycle/write-fence-assets-apply.sql"
asset_test "$creative/test.sql" gasbola_private.creative_projects 39900000-0000-4000-8000-000000000001
bash "$creative/concurrency-ci.sh" "$container" "$db"
asset_group creative "$lifecycle/write-fence-assets-rollback.sql"
# Replay the installed combined migration exactly once, in production order.
run_sql < supabase/migrations/20261208121932_gasbola_canonical_platform_console_and_service_entitlement.sql
run_sql < "$console/test.sql"
run_sql < "$access/test.sql"
cmp supabase/candidates/canonical-admin-closure/apply.sql supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql
cmp supabase/candidates/canonical-admin-closure/rollback.sql supabase/rollback/20261208133757_gasbola_canonical_admin_closure_rollback.sql
run_sql < supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql
run_sql < supabase/candidates/canonical-admin-closure/test.sql
# Replay the installed admin edit only after its platform console dependency; no additional fixture writes.
club_edit=supabase/candidates/canonical-platform-club-edit
cmp "$club_edit/apply.sql" supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql
cmp "$club_edit/rollback.sql" supabase/rollback/20261210084529_gasbola_canonical_platform_club_edit_default_off_rollback.sql
run_sql < supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql
run_sql -At -c "SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE p.proname='edit_platform_club_identity' AND n.nspname IN ('public','gasbola_private')" | grep -qx t
run_sql -At -c "SELECT md5(prosrc)='e9b89d4d5fd23a61cf04ce8024b42de3' FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure" | grep -qx t
audit_acl="$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")"
run_sql < "$lifecycle/audit-apply.sql"
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")" == "$audit_acl" ]]
run_sql < "$lifecycle/audit-rollback.sql"
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")" == "$audit_acl" ]]
run_sql < supabase/rollback/20261210084529_gasbola_canonical_platform_club_edit_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL AND to_regprocedure('gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL AND (SELECT md5(prosrc)='0b366a3520e3864635e0f87c2653f97c' FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure)" | grep -qx t
echo 'Installed platform club edit default-OFF migration/rollback passed'
# STEP-18: exercise the exact existing CMS activation/rollback candidates only in this CI database.
# Reuse the existing console and default-OFF regression data; both scripts roll back their own fixtures.
publication=supabase/candidates/canonical-platform-publication
cms_assert_catalog() {
  local body="$1" reader="$2"
  run_sql -At -c "SELECT (SELECT md5(prosrc)='$body' AND prosecdef AND proconfig=ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure) AND (SELECT md5(prosrc)='ef91c097e89c9f7b01267af17d65d72a' AND NOT prosecdef AND proconfig=ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='public.save_platform_content(text,uuid,uuid,bigint,text,text,text)'::regprocedure) AND (SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p WHERE p.oid IN ('public.save_platform_content(text,uuid,uuid,bigint,text,text,text)'::regprocedure,'gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure)) AND (SELECT count(*)=1 AND bool_and(policyname='platform_content_published_read' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles @> ARRAY['anon','authenticated']::name[] AND cardinality(roles)=2 AND qual='$reader' AND with_check IS NULL) FROM pg_policies WHERE schemaname='public' AND tablename='platform_content_publications') AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.platform_content_publications'::regclass) AND NOT has_table_privilege('anon','public.platform_content_publications','INSERT,UPDATE,DELETE,TRUNCATE') AND NOT has_table_privilege('authenticated','public.platform_content_publications','INSERT,UPDATE,DELETE,TRUNCATE') AND has_table_privilege('anon','public.platform_content_publications','SELECT') AND has_table_privilege('authenticated','public.platform_content_publications','SELECT')" | grep -qx t
}
cms_counts() {
  run_sql -At -c "SELECT (SELECT count(*) FROM gasbola_private.platform_content_drafts),(SELECT count(*) FROM public.platform_content_publications),(SELECT count(*) FROM gasbola_private.platform_content_audit)"
}
cms_before="$(cms_counts)"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 true
run_sql < "$publication/verify.sql"
run_sql < "$publication/activate.sql"
cms_assert_catalog 9414faf962d34048b58db55588cc6fa0 true
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$console/test.sql"
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$publication/rollback.sql"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 false
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < supabase/candidates/canonical-admin-closure/test.sql
[[ "$(cms_counts)" == "$cms_before" ]]
# Reactivation must accept the hidden, empty projection without creating any rows.
run_sql < "$publication/activate.sql"
cms_assert_catalog 9414faf962d34048b58db55588cc6fa0 true
run_sql < "$publication/rollback.sql"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 false
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$publication/verify.sql"
# Restore the original reader policy ONLY in CI for the pre-existing downstream rollback test.
run_sql -c "ALTER POLICY platform_content_published_read ON public.platform_content_publications USING (true)"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 true
echo 'CMS publication candidate activation, existing CRUD/ACL, rollback and empty reactivation passed (CI only)'
# STEP-18 suspension preflight: install/fence/rollback only, no new fixture data or status writes.
suspension=supabase/candidates/canonical-platform-club-suspension
suspension_before="$(run_sql -At -c "SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id)::text,'[]')) FROM public.clubs c")"
run_sql < supabase/migrations/20261210121122_gasbola_canonical_club_suspension_preflight_default_off.sql
run_sql < "$suspension/verify.sql"
run_sql < supabase/rollback/20261210121122_gasbola_canonical_club_suspension_preflight_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_club_suspension_preflight(uuid)') IS NULL AND to_regprocedure('gasbola_private.platform_club_suspension_preflight(uuid)') IS NULL" | grep -qx t
[[ "$(run_sql -At -c "SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id)::text,'[]')) FROM public.clubs c")" == "$suspension_before" ]]
echo 'Suspension preflight candidate default-OFF install/fence/rollback passed (CI only)'
run_sql < supabase/rollback/20261208133757_gasbola_canonical_admin_closure_rollback.sql
run_sql < "$console/test.sql"
run_sql < supabase/rollback/20261208121932_gasbola_canonical_platform_console_and_service_entitlement_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_control(text,integer,integer)') IS NULL AND to_regclass('gasbola_private.platform_content_drafts') IS NOT NULL AND to_regprocedure('public.get_service_access()') IS NULL AND to_regclass('gasbola_private.service_access_events') IS NULL" | grep -qx t
echo 'Installed platform console and entitlement migration/rollback passed'
run_sql < supabase/rollback/20261208110201_canonical_creative_projects_rollback.sql
formation=supabase/candidates/canonical-official-formation
cmp "$formation/apply.sql" supabase/migrations/20261209072114_gasbola_canonical_official_formation.sql
cmp "$formation/rollback.sql" supabase/rollback/20261209072114_gasbola_canonical_official_formation_rollback.sql
run_sql < supabase/migrations/20261209072114_gasbola_canonical_official_formation.sql
run_sql < "$formation/test.sql"
fixture_formation=supabase/candidates/canonical-fixture-formation
run_sql < "$fixture_formation/apply.sql"
run_sql < "$fixture_formation/test.sql"
rules=supabase/candidates/canonical-discipline-policy
run_sql < supabase/candidates/canonical-match-discipline/apply.sql
run_sql < "$rules/apply.sql"
run_sql < "$rules/test.sql"
run_sql < "$rules/rollback.sql"
run_sql < supabase/candidates/canonical-match-discipline/rollback.sql
echo 'CANONICAL_DISCIPLINE_POLICY_ROLLBACK_PASS'
run_sql < "$fixture_formation/rollback.sql"
run_sql -At -c "SELECT md5(prosrc)='4d26ea81765f74dd97e651c50049e7f5' FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure" | grep -qx t
echo 'CANONICAL_FIXTURE_FORMATION_ROLLBACK_PASS'
# Verify the exact production-combined DDL and eligibility candidate.
run_sql < supabase/candidates/canonical-match-discipline/apply.sql
run_sql < supabase/migrations/20261209104920_gasbola_canonical_fixture_formation_discipline_policy.sql
run_sql < "$fixture_formation/test.sql"
run_sql < "$rules/test.sql"
eligibility=supabase/candidates/canonical-eligible-fixture-formation
run_sql < supabase/migrations/20261209110421_gasbola_canonical_eligible_fixture_formation.sql
run_sql < "$eligibility/test.sql"
substitutions=supabase/candidates/canonical-live-substitution
run_sql < supabase/migrations/20261209114938_gasbola_canonical_live_substitution_discipline_finalization.sql
run_sql < "$substitutions/test.sql"
starters=supabase/candidates/canonical-starting-lineup
run_sql < supabase/migrations/20261209121756_gasbola_canonical_starting_lineup_active_player.sql
run_sql < "$starters/test.sql"
dismissal=supabase/candidates/canonical-dismissal-replacement
run_sql < supabase/migrations/20261209123759_gasbola_canonical_dismissal_replacement.sql
run_sql < "$dismissal/test.sql"
run_sql < supabase/rollback/20261209123759_gasbola_canonical_dismissal_replacement_rollback.sql
echo 'CANONICAL_DISMISSAL_REPLACEMENT_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209121756_gasbola_canonical_starting_lineup_active_player_rollback.sql
echo 'CANONICAL_STARTING_LINEUP_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209114938_gasbola_canonical_live_substitution_discipline_finalization_rollback.sql
echo 'CANONICAL_LIVE_SUBSTITUTION_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209110421_gasbola_canonical_eligible_fixture_formation_rollback.sql
run_sql < supabase/rollback/20261209104920_gasbola_canonical_fixture_formation_discipline_policy_rollback.sql
run_sql < supabase/candidates/canonical-match-discipline/rollback.sql
echo 'CANONICAL_FORMATION_POLICY_COMBINED_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209072114_gasbola_canonical_official_formation_rollback.sql
run_sql -At -c "SELECT md5(prosrc)='1550ae23f33321037f5496406e769bb2' FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure" | grep -qx t
manual=supabase/candidates/canonical-manual-season-fixtures
run_sql < "$manual/apply.sql"
run_sql < "$manual/test.sql"
run_sql < "$manual/rollback.sql"
logos=supabase/candidates/canonical-squad-logos
run_sql < "$logos/apply.sql"
asset_group squad "$lifecycle/write-fence-assets-apply.sql"
asset_test "$logos/test.sql" gasbola_private.squad_logo_slots 22000000-0000-4000-8000-000000000001
asset_group squad "$lifecycle/write-fence-assets-rollback.sql"
run_sql < "$logos/rollback.sql"
discipline=supabase/candidates/canonical-match-discipline
run_sql < "$discipline/apply.sql"
run_sql < "$discipline/test.sql"
run_sql < "$discipline/rollback.sql"
# Verify the installed combined migration and atomic rollback, not only its components.
run_sql < supabase/migrations/20261209082521_gasbola_canonical_manual_fixtures_squad_logos_match_discipline.sql
run_sql < "$manual/test.sql"
run_sql < "$logos/test.sql"
run_sql < "$discipline/test.sql"
run_sql < supabase/rollback/20261209082521_gasbola_canonical_manual_fixtures_squad_logos_match_discipline_rollback.sql
run_sql -At -c "SELECT to_regclass('gasbola_private.squad_logo_slots') IS NULL AND md5(prosrc)='9f2b793b7582203a7bae3614f3541050' FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure" | grep -qx t
echo 'CANONICAL_MATCHDAY_COMBINED_ROLLBACK_PASS'
run_sql -At -c "SELECT NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname IN ('aa_lifecycle_write_fence','aa_lifecycle_root_fence'))" | grep -qx t
run_sql -c "DROP FUNCTION gasbola_private.lifecycle_club_row_fence()"
# A separate disposable database proves actual concurrent transactions, not just stale sequential requests.
race_db=gasbola_business_race_ci
docker exec "$container" createdb -U postgres -T "$db" "$race_db"
race_sql() { docker exec -i "$container" psql -X -U postgres -d "$race_db" -v ON_ERROR_STOP=1 "$@"; }
race_sql <<'SQL'
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19800000-0000-4000-8000-000000000001','authenticated','authenticated','draft-race@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29800000-0000-4000-8000-000000000001','19800000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29800000-0000-4000-8000-000000000002','19800000-0000-4000-8000-000000000001',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39800000-0000-4000-8000-000000000001','Draft race fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49800000-0000-4000-8000-000000000001','39800000-0000-4000-8000-000000000001','19800000-0000-4000-8000-000000000001','OWNER','APPROVED');
SQL
race_sql <<'SQL' &
SET application_name='gb-business-race-a';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT public.save_club_business_draft('39800000-0000-4000-8000-000000000001',0,'{"payment":"DANA","offers":[{"category":"MABAR","title":"Winner A","price":25000}]}');
SELECT pg_sleep(8);
COMMIT;
SQL
first_pid=$!
first_ready=0
for i in $(seq 1 60); do
  if [[ "$(race_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-business-race-a' AND wait_event='PgSleep'")" == 1 ]]; then first_ready=1; break; fi
  sleep 0.1
done
if [[ "$first_ready" != 1 ]]; then wait "$first_pid"; echo 'BUSINESS_RACE_FIRST_NOT_READY'; exit 1; fi
race_sql <<'SQL' &
SET application_name='gb-business-race-b';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $race$ DECLARE r jsonb; BEGIN
  BEGIN PERFORM public.save_club_business_draft('39800000-0000-4000-8000-000000000001',0,'{"payment":"TRANSFER","offers":[]}'); RAISE EXCEPTION 'BUSINESS_RACE_STALE_ACCEPTED'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  r:=public.get_club_business_draft('39800000-0000-4000-8000-000000000001');
  IF r->>'revision' IS DISTINCT FROM '1' OR r->'draft' IS DISTINCT FROM '{"payment":"DANA","offers":[{"category":"MABAR","title":"Winner A","price":25000}]}'::jsonb THEN RAISE EXCEPTION 'BUSINESS_RACE_DATA_LOST'; END IF;
END $race$;
COMMIT;
SQL
second_pid=$!
second_waiting=0
for i in $(seq 1 60); do
  if [[ "$(race_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-business-race-b' AND wait_event_type='Lock'")" == 1 ]]; then second_waiting=1; break; fi
  sleep 0.1
done
wait "$first_pid"
wait "$second_pid"
[[ "$second_waiting" == 1 ]] || { echo 'BUSINESS_RACE_NO_OVERLAP'; exit 1; }
# Revoke the Owner while retaining the already-issued authenticated session.
race_sql <<'SQL'
UPDATE public.club_memberships SET status='INACTIVE' WHERE id='49800000-0000-4000-8000-000000000001';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $revoked$ BEGIN
  BEGIN PERFORM public.get_club_business_draft('39800000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'REVOKED_OWNER_READ'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
  BEGIN PERFORM public.save_club_business_draft('39800000-0000-4000-8000-000000000001',1,'{"payment":"UNDECIDED","offers":[]}'); RAISE EXCEPTION 'REVOKED_OWNER_WRITE'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
END $revoked$;
RESET ROLE;
DO $verify$ BEGIN
  IF (SELECT revision FROM gasbola_private.club_business_drafts WHERE club_id='39800000-0000-4000-8000-000000000001') IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'BUSINESS_RACE_REVISION_MUTATED'; END IF;
END $verify$;
COMMIT;
SQL
docker exec "$container" dropdb -U postgres "$race_db"
echo 'BUSINESS_CONCURRENT_SAVE_AND_OWNER_REVOCATION_PASS'
run_sql < supabase/rollback/20261207105150_gasbola_canonical_business_draft_rollback.sql
run_sql < supabase/rollback/20261207093623_gasbola_canonical_identity_media_rollback.sql
run_sql < "$integration/rollback.sql"
run_sql < "$social/test.sql"
run_sql < supabase/rollback/20261207074316_gasbola_canonical_social_profiles_rollback.sql
run_sql < "$bio/test.sql"
run_sql < "$bio/rollback.sql"
run_sql < "$defaults/test.sql"
run_sql < "$defaults/rollback.sql"
run_sql < "$guest/test.sql"
run_sql < "$guest/rollback.sql"
run_sql < "$finance/test.sql"
run_sql < "$finance/rollback.sql"
run_sql < supabase/tests/club_finance_manual_ledger.sql
run_sql < "supabase/rollback/20261206230919_gasbola_go_live_direct_write_guard_rollback.sql"
run_sql < "supabase/migrations/20261206230919_gasbola_go_live_direct_write_guard.sql"
run_sql < "$direct_guard/test.sql"
run_sql < "supabase/rollback/20261206230919_gasbola_go_live_direct_write_guard_rollback.sql"
run_sql < "$onboarding/test.sql"
run_sql < "supabase/rollback/20261206145600_gasbola_go_live_demo_guard_rollback.sql"
run_sql < "supabase/rollback/20261206133741_gasbola_canonical_club_onboarding_rollback.sql"
run_sql < "$journal/test.sql"
run_sql < "$journal/rollback.sql"
run_sql < "supabase/rollback/20261206112108_gasbola_f01_atomic_operations_and_receipt_status_rollback.sql"
 "$file")" = 1
 {
  awk 'tolower($0)!="rollback;"' "$file"
  cat <<SQL
RESET ROLE;
ALTER TABLE public.clubs DROP CONSTRAINT clubs_status_check;
ALTER TABLE public.clubs ADD CONSTRAINT clubs_status_check CHECK(status IN ('PENDING','APPROVED','REJECTED','ARCHIVED','SUSPENDED'));
UPDATE public.clubs SET status='SUSPENDED',admission_mode='CLOSED',public_showcase=false WHERE id='$club';
DO \$asset\$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM $rel WHERE club_id='$club') THEN RAISE EXCEPTION 'EXISTING_ASSET_SCOPE_MISSING'; END IF;
 BEGIN
  UPDATE $rel SET club_id=club_id WHERE club_id='$club';
  RAISE EXCEPTION 'SUSPENDED_ASSET_WRITE_ACCEPTED';
 EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM IS DISTINCT FROM 'CLUB_SUSPENDED_READ_ONLY' THEN RAISE; END IF; END;
END \$asset\$;
SELECT 'LIFECYCLE_EXISTING_ASSET_FENCE_PASS:$rel';
ROLLBACK;
SQL
 } | run_sql
}
run_sql -At -c "SELECT count(*)=4 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('public','transition_platform_club'),('gasbola_private','transition_platform_club'),('public','get_suspended_club_history'),('gasbola_private','suspended_club_history'))" | grep -qx t
run_sql < "$lifecycle/transition-core-rollback.sql"
run_sql < "$lifecycle/history-rollback.sql"
run_sql < "$lifecycle/recovery-lock-rollback.sql"
[[ "$(run_sql -At -c "SELECT string_agg(proname||':'||coalesce(proacl::text,''),',' ORDER BY proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='gasbola_private' AND p.proname IN ('matchday_recovery_reserve','matchday_recovery_execute')")" == "$recovery_acl" ]]
run_sql -At -c "SELECT to_regprocedure('public.transition_platform_club(uuid,uuid,bigint,text,text)') IS NULL AND to_regprocedure('gasbola_private.transition_platform_club(uuid,uuid,bigint,text,text)') IS NULL AND to_regprocedure('public.get_suspended_club_history(uuid,text,integer,integer)') IS NULL AND to_regprocedure('gasbola_private.suspended_club_history(uuid,text,integer,integer)') IS NULL" | grep -qx t
run_sql < supabase/rollback/20261210123846_gasbola_canonical_suspension_owner_guard_rollback.sql
run_sql < supabase/rollback/20261209000353_gasbola_canonical_build_first_rollback.sql
run_sql < supabase/rollback/20261210134645_gasbola_canonical_suspension_recovery_scope_rollback.sql
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_club_suspension_preflight(uuid)'::regprocedure")" == "$preflight_acl" ]]
run_sql < "$suspension/verify.sql"
run_sql < supabase/rollback/20261210121122_gasbola_canonical_club_suspension_preflight_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_club_suspension_preflight(uuid)') IS NULL AND to_regprocedure('gasbola_private.platform_club_suspension_preflight(uuid)') IS NULL" | grep -qx t
run_sql < supabase/rollback/20261207074340_gasbola_canonical_ai_production_engine_rollback.sql
run_sql < "$integration/test.sql"
access=supabase/candidates/canonical-service-entitlement
media=supabase/candidates/canonical-identity-media
cmp "$media/apply.sql" supabase/migrations/20261207093623_gasbola_canonical_identity_media.sql
cmp "$media/rollback.sql" supabase/rollback/20261207093623_gasbola_canonical_identity_media_rollback.sql
run_sql < supabase/migrations/20261207093623_gasbola_canonical_identity_media.sql
run_sql < "$media/test.sql"
# Club cover candidate: isolated Storage metadata RLS, preserve baseline policies.
cover=supabase/candidates/canonical-club-cover
run_sql -c "INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES ('gasbola-media','gasbola-media',false,5242880,ARRAY['image/jpeg','image/png','image/webp']) ON CONFLICT (id) DO NOTHING"
baseline=$(run_sql -At -c "SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY policyname),'[]'::jsonb) FROM pg_policies p WHERE schemaname='storage' AND tablename='objects'")
cmp "$cover/apply.sql" supabase/migrations/20261209015751_gasbola_canonical_club_cover.sql
cmp "$cover/rollback.sql" supabase/rollback/20261209015751_gasbola_canonical_club_cover_rollback.sql
for attempt in 1 2; do
  run_sql < supabase/migrations/20261209015751_gasbola_canonical_club_cover.sql
  run_sql < "$cover/test.sql"
  run_sql < supabase/rollback/20261209015751_gasbola_canonical_club_cover_rollback.sql
  restored=$(run_sql -At -c "SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY policyname),'[]'::jsonb) FROM pg_policies p WHERE schemaname='storage' AND tablename='objects'")
  test "$baseline" = "$restored"
  run_sql -At -c "SELECT to_regprocedure('gasbola_private.club_cover_object_allowed(text,boolean)') IS NULL" | grep -qx t
done
draft=supabase/candidates/canonical-business-draft
cmp "$draft/apply.sql" supabase/migrations/20261207105150_gasbola_canonical_business_draft.sql
cmp "$draft/rollback.sql" supabase/rollback/20261207105150_gasbola_canonical_business_draft_rollback.sql
run_sql < supabase/migrations/20261207105150_gasbola_canonical_business_draft.sql
run_sql < "$draft/test.sql"
commercial=supabase/candidates/canonical-commercial-details
cmp "$commercial/apply.sql" supabase/migrations/20261209061831_gasbola_canonical_commercial_details.sql
cmp "$commercial/rollback.sql" supabase/rollback/20261209061831_gasbola_canonical_commercial_details_rollback.sql
run_sql < supabase/migrations/20261209061831_gasbola_canonical_commercial_details.sql
run_sql < "$commercial/test.sql"
run_sql < supabase/rollback/20261209061831_gasbola_canonical_commercial_details_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_club_commercial_details(uuid)') IS NULL" | grep -qx t
creative=supabase/candidates/canonical-creative-projects
cmp "$creative/apply.sql" supabase/migrations/20261208110201_canonical_creative_projects.sql
cmp "$creative/rollback.sql" supabase/rollback/20261208110201_canonical_creative_projects_rollback.sql
run_sql < supabase/migrations/20261208110201_canonical_creative_projects.sql
run_sql < "$creative/test.sql"
bash "$creative/concurrency-ci.sh" "$container" "$db"
# Replay the installed combined migration exactly once, in production order.
run_sql < supabase/migrations/20261208121932_gasbola_canonical_platform_console_and_service_entitlement.sql
run_sql < "$console/test.sql"
run_sql < "$access/test.sql"
cmp supabase/candidates/canonical-admin-closure/apply.sql supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql
cmp supabase/candidates/canonical-admin-closure/rollback.sql supabase/rollback/20261208133757_gasbola_canonical_admin_closure_rollback.sql
run_sql < supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql
run_sql < supabase/candidates/canonical-admin-closure/test.sql
# Replay the installed admin edit only after its platform console dependency; no additional fixture writes.
club_edit=supabase/candidates/canonical-platform-club-edit
cmp "$club_edit/apply.sql" supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql
cmp "$club_edit/rollback.sql" supabase/rollback/20261210084529_gasbola_canonical_platform_club_edit_default_off_rollback.sql
run_sql < supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql
run_sql -At -c "SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE p.proname='edit_platform_club_identity' AND n.nspname IN ('public','gasbola_private')" | grep -qx t
run_sql -At -c "SELECT md5(prosrc)='e9b89d4d5fd23a61cf04ce8024b42de3' FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure" | grep -qx t
audit_acl="$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")"
run_sql < "$lifecycle/audit-apply.sql"
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")" == "$audit_acl" ]]
run_sql < "$lifecycle/audit-rollback.sql"
[[ "$(run_sql -At -c "SELECT coalesce(proacl::text,'') FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure")" == "$audit_acl" ]]
run_sql < supabase/rollback/20261210084529_gasbola_canonical_platform_club_edit_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL AND to_regprocedure('gasbola_private.edit_platform_club_identity(uuid,uuid,bigint,text,text,text,text)') IS NULL AND (SELECT md5(prosrc)='0b366a3520e3864635e0f87c2653f97c' FROM pg_proc WHERE oid='gasbola_private.platform_control_read(text,integer,integer)'::regprocedure)" | grep -qx t
echo 'Installed platform club edit default-OFF migration/rollback passed'
# STEP-18: exercise the exact existing CMS activation/rollback candidates only in this CI database.
# Reuse the existing console and default-OFF regression data; both scripts roll back their own fixtures.
publication=supabase/candidates/canonical-platform-publication
cms_assert_catalog() {
  local body="$1" reader="$2"
  run_sql -At -c "SELECT (SELECT md5(prosrc)='$body' AND prosecdef AND proconfig=ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure) AND (SELECT md5(prosrc)='ef91c097e89c9f7b01267af17d65d72a' AND NOT prosecdef AND proconfig=ARRAY['search_path=\"\"'] FROM pg_proc WHERE oid='public.save_platform_content(text,uuid,uuid,bigint,text,text,text)'::regprocedure) AND (SELECT count(*)=2 AND bool_and(NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('service_role',p.oid,'EXECUTE') AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')) FROM pg_proc p WHERE p.oid IN ('public.save_platform_content(text,uuid,uuid,bigint,text,text,text)'::regprocedure,'gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure)) AND (SELECT count(*)=1 AND bool_and(policyname='platform_content_published_read' AND cmd='SELECT' AND permissive='PERMISSIVE' AND roles @> ARRAY['anon','authenticated']::name[] AND cardinality(roles)=2 AND qual='$reader' AND with_check IS NULL) FROM pg_policies WHERE schemaname='public' AND tablename='platform_content_publications') AND (SELECT relrowsecurity FROM pg_class WHERE oid='public.platform_content_publications'::regclass) AND NOT has_table_privilege('anon','public.platform_content_publications','INSERT,UPDATE,DELETE,TRUNCATE') AND NOT has_table_privilege('authenticated','public.platform_content_publications','INSERT,UPDATE,DELETE,TRUNCATE') AND has_table_privilege('anon','public.platform_content_publications','SELECT') AND has_table_privilege('authenticated','public.platform_content_publications','SELECT')" | grep -qx t
}
cms_counts() {
  run_sql -At -c "SELECT (SELECT count(*) FROM gasbola_private.platform_content_drafts),(SELECT count(*) FROM public.platform_content_publications),(SELECT count(*) FROM gasbola_private.platform_content_audit)"
}
cms_before="$(cms_counts)"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 true
run_sql < "$publication/verify.sql"
run_sql < "$publication/activate.sql"
cms_assert_catalog 9414faf962d34048b58db55588cc6fa0 true
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$console/test.sql"
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$publication/rollback.sql"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 false
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < supabase/candidates/canonical-admin-closure/test.sql
[[ "$(cms_counts)" == "$cms_before" ]]
# Reactivation must accept the hidden, empty projection without creating any rows.
run_sql < "$publication/activate.sql"
cms_assert_catalog 9414faf962d34048b58db55588cc6fa0 true
run_sql < "$publication/rollback.sql"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 false
[[ "$(cms_counts)" == "$cms_before" ]]
run_sql < "$publication/verify.sql"
# Restore the original reader policy ONLY in CI for the pre-existing downstream rollback test.
run_sql -c "ALTER POLICY platform_content_published_read ON public.platform_content_publications USING (true)"
cms_assert_catalog 9fa2637d8fdee8449d9719698ed9d0c7 true
echo 'CMS publication candidate activation, existing CRUD/ACL, rollback and empty reactivation passed (CI only)'
# STEP-18 suspension preflight: install/fence/rollback only, no new fixture data or status writes.
suspension=supabase/candidates/canonical-platform-club-suspension
suspension_before="$(run_sql -At -c "SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id)::text,'[]')) FROM public.clubs c")"
run_sql < supabase/migrations/20261210121122_gasbola_canonical_club_suspension_preflight_default_off.sql
run_sql < "$suspension/verify.sql"
run_sql < supabase/rollback/20261210121122_gasbola_canonical_club_suspension_preflight_default_off_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_club_suspension_preflight(uuid)') IS NULL AND to_regprocedure('gasbola_private.platform_club_suspension_preflight(uuid)') IS NULL" | grep -qx t
[[ "$(run_sql -At -c "SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id)::text,'[]')) FROM public.clubs c")" == "$suspension_before" ]]
echo 'Suspension preflight candidate default-OFF install/fence/rollback passed (CI only)'
run_sql < supabase/rollback/20261208133757_gasbola_canonical_admin_closure_rollback.sql
run_sql < "$console/test.sql"
run_sql < supabase/rollback/20261208121932_gasbola_canonical_platform_console_and_service_entitlement_rollback.sql
run_sql -At -c "SELECT to_regprocedure('public.get_platform_control(text,integer,integer)') IS NULL AND to_regclass('gasbola_private.platform_content_drafts') IS NOT NULL AND to_regprocedure('public.get_service_access()') IS NULL AND to_regclass('gasbola_private.service_access_events') IS NULL" | grep -qx t
echo 'Installed platform console and entitlement migration/rollback passed'
run_sql < supabase/rollback/20261208110201_canonical_creative_projects_rollback.sql
formation=supabase/candidates/canonical-official-formation
cmp "$formation/apply.sql" supabase/migrations/20261209072114_gasbola_canonical_official_formation.sql
cmp "$formation/rollback.sql" supabase/rollback/20261209072114_gasbola_canonical_official_formation_rollback.sql
run_sql < supabase/migrations/20261209072114_gasbola_canonical_official_formation.sql
run_sql < "$formation/test.sql"
fixture_formation=supabase/candidates/canonical-fixture-formation
run_sql < "$fixture_formation/apply.sql"
run_sql < "$fixture_formation/test.sql"
rules=supabase/candidates/canonical-discipline-policy
run_sql < supabase/candidates/canonical-match-discipline/apply.sql
run_sql < "$rules/apply.sql"
run_sql < "$rules/test.sql"
run_sql < "$rules/rollback.sql"
run_sql < supabase/candidates/canonical-match-discipline/rollback.sql
echo 'CANONICAL_DISCIPLINE_POLICY_ROLLBACK_PASS'
run_sql < "$fixture_formation/rollback.sql"
run_sql -At -c "SELECT md5(prosrc)='4d26ea81765f74dd97e651c50049e7f5' FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure" | grep -qx t
echo 'CANONICAL_FIXTURE_FORMATION_ROLLBACK_PASS'
# Verify the exact production-combined DDL and eligibility candidate.
run_sql < supabase/candidates/canonical-match-discipline/apply.sql
run_sql < supabase/migrations/20261209104920_gasbola_canonical_fixture_formation_discipline_policy.sql
run_sql < "$fixture_formation/test.sql"
run_sql < "$rules/test.sql"
eligibility=supabase/candidates/canonical-eligible-fixture-formation
run_sql < supabase/migrations/20261209110421_gasbola_canonical_eligible_fixture_formation.sql
run_sql < "$eligibility/test.sql"
substitutions=supabase/candidates/canonical-live-substitution
run_sql < supabase/migrations/20261209114938_gasbola_canonical_live_substitution_discipline_finalization.sql
run_sql < "$substitutions/test.sql"
starters=supabase/candidates/canonical-starting-lineup
run_sql < supabase/migrations/20261209121756_gasbola_canonical_starting_lineup_active_player.sql
run_sql < "$starters/test.sql"
dismissal=supabase/candidates/canonical-dismissal-replacement
run_sql < supabase/migrations/20261209123759_gasbola_canonical_dismissal_replacement.sql
run_sql < "$dismissal/test.sql"
run_sql < supabase/rollback/20261209123759_gasbola_canonical_dismissal_replacement_rollback.sql
echo 'CANONICAL_DISMISSAL_REPLACEMENT_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209121756_gasbola_canonical_starting_lineup_active_player_rollback.sql
echo 'CANONICAL_STARTING_LINEUP_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209114938_gasbola_canonical_live_substitution_discipline_finalization_rollback.sql
echo 'CANONICAL_LIVE_SUBSTITUTION_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209110421_gasbola_canonical_eligible_fixture_formation_rollback.sql
run_sql < supabase/rollback/20261209104920_gasbola_canonical_fixture_formation_discipline_policy_rollback.sql
run_sql < supabase/candidates/canonical-match-discipline/rollback.sql
echo 'CANONICAL_FORMATION_POLICY_COMBINED_ROLLBACK_PASS'
run_sql < supabase/rollback/20261209072114_gasbola_canonical_official_formation_rollback.sql
run_sql -At -c "SELECT md5(prosrc)='1550ae23f33321037f5496406e769bb2' FROM pg_proc WHERE oid='gasbola_private.edit_competition_teams(uuid,uuid,uuid,bigint,text,jsonb,text)'::regprocedure" | grep -qx t
manual=supabase/candidates/canonical-manual-season-fixtures
run_sql < "$manual/apply.sql"
run_sql < "$manual/test.sql"
run_sql < "$manual/rollback.sql"
logos=supabase/candidates/canonical-squad-logos
run_sql < "$logos/apply.sql"
run_sql < "$logos/test.sql"
run_sql < "$logos/rollback.sql"
discipline=supabase/candidates/canonical-match-discipline
run_sql < "$discipline/apply.sql"
run_sql < "$discipline/test.sql"
run_sql < "$discipline/rollback.sql"
# Verify the installed combined migration and atomic rollback, not only its components.
run_sql < supabase/migrations/20261209082521_gasbola_canonical_manual_fixtures_squad_logos_match_discipline.sql
run_sql < "$manual/test.sql"
run_sql < "$logos/test.sql"
run_sql < "$discipline/test.sql"
run_sql < supabase/rollback/20261209082521_gasbola_canonical_manual_fixtures_squad_logos_match_discipline_rollback.sql
run_sql -At -c "SELECT to_regclass('gasbola_private.squad_logo_slots') IS NULL AND md5(prosrc)='9f2b793b7582203a7bae3614f3541050' FROM pg_proc WHERE oid='gasbola_private.manage_matchday(uuid,uuid,uuid,uuid,bigint,text,uuid,text,uuid,uuid,integer,text,text)'::regprocedure" | grep -qx t
echo 'CANONICAL_MATCHDAY_COMBINED_ROLLBACK_PASS'
# A separate disposable database proves actual concurrent transactions, not just stale sequential requests.
race_db=gasbola_business_race_ci
docker exec "$container" createdb -U postgres -T "$db" "$race_db"
race_sql() { docker exec -i "$container" psql -X -U postgres -d "$race_db" -v ON_ERROR_STOP=1 "$@"; }
race_sql <<'SQL'
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19800000-0000-4000-8000-000000000001','authenticated','authenticated','draft-race@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29800000-0000-4000-8000-000000000001','19800000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29800000-0000-4000-8000-000000000002','19800000-0000-4000-8000-000000000001',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39800000-0000-4000-8000-000000000001','Draft race fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49800000-0000-4000-8000-000000000001','39800000-0000-4000-8000-000000000001','19800000-0000-4000-8000-000000000001','OWNER','APPROVED');
SQL
race_sql <<'SQL' &
SET application_name='gb-business-race-a';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT public.save_club_business_draft('39800000-0000-4000-8000-000000000001',0,'{"payment":"DANA","offers":[{"category":"MABAR","title":"Winner A","price":25000}]}');
SELECT pg_sleep(8);
COMMIT;
SQL
first_pid=$!
first_ready=0
for i in $(seq 1 60); do
  if [[ "$(race_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-business-race-a' AND wait_event='PgSleep'")" == 1 ]]; then first_ready=1; break; fi
  sleep 0.1
done
if [[ "$first_ready" != 1 ]]; then wait "$first_pid"; echo 'BUSINESS_RACE_FIRST_NOT_READY'; exit 1; fi
race_sql <<'SQL' &
SET application_name='gb-business-race-b';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $race$ DECLARE r jsonb; BEGIN
  BEGIN PERFORM public.save_club_business_draft('39800000-0000-4000-8000-000000000001',0,'{"payment":"TRANSFER","offers":[]}'); RAISE EXCEPTION 'BUSINESS_RACE_STALE_ACCEPTED'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  r:=public.get_club_business_draft('39800000-0000-4000-8000-000000000001');
  IF r->>'revision' IS DISTINCT FROM '1' OR r->'draft' IS DISTINCT FROM '{"payment":"DANA","offers":[{"category":"MABAR","title":"Winner A","price":25000}]}'::jsonb THEN RAISE EXCEPTION 'BUSINESS_RACE_DATA_LOST'; END IF;
END $race$;
COMMIT;
SQL
second_pid=$!
second_waiting=0
for i in $(seq 1 60); do
  if [[ "$(race_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-business-race-b' AND wait_event_type='Lock'")" == 1 ]]; then second_waiting=1; break; fi
  sleep 0.1
done
wait "$first_pid"
wait "$second_pid"
[[ "$second_waiting" == 1 ]] || { echo 'BUSINESS_RACE_NO_OVERLAP'; exit 1; }
# Revoke the Owner while retaining the already-issued authenticated session.
race_sql <<'SQL'
UPDATE public.club_memberships SET status='INACTIVE' WHERE id='49800000-0000-4000-8000-000000000001';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19800000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19800000-0000-4000-8000-000000000001","session_id":"29800000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $revoked$ BEGIN
  BEGIN PERFORM public.get_club_business_draft('39800000-0000-4000-8000-000000000001'); RAISE EXCEPTION 'REVOKED_OWNER_READ'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
  BEGIN PERFORM public.save_club_business_draft('39800000-0000-4000-8000-000000000001',1,'{"payment":"UNDECIDED","offers":[]}'); RAISE EXCEPTION 'REVOKED_OWNER_WRITE'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
END $revoked$;
RESET ROLE;
DO $verify$ BEGIN
  IF (SELECT revision FROM gasbola_private.club_business_drafts WHERE club_id='39800000-0000-4000-8000-000000000001') IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'BUSINESS_RACE_REVISION_MUTATED'; END IF;
END $verify$;
COMMIT;
SQL
docker exec "$container" dropdb -U postgres "$race_db"
echo 'BUSINESS_CONCURRENT_SAVE_AND_OWNER_REVOCATION_PASS'
run_sql < supabase/rollback/20261207105150_gasbola_canonical_business_draft_rollback.sql
run_sql < supabase/rollback/20261207093623_gasbola_canonical_identity_media_rollback.sql
run_sql < "$integration/rollback.sql"
run_sql < "$social/test.sql"
run_sql < supabase/rollback/20261207074316_gasbola_canonical_social_profiles_rollback.sql
run_sql < "$bio/test.sql"
run_sql < "$bio/rollback.sql"
run_sql < "$defaults/test.sql"
run_sql < "$defaults/rollback.sql"
run_sql < "$guest/test.sql"
run_sql < "$guest/rollback.sql"
run_sql < "$finance/test.sql"
run_sql < "$finance/rollback.sql"
run_sql < supabase/tests/club_finance_manual_ledger.sql
run_sql < "supabase/rollback/20261206230919_gasbola_go_live_direct_write_guard_rollback.sql"
run_sql < "supabase/migrations/20261206230919_gasbola_go_live_direct_write_guard.sql"
run_sql < "$direct_guard/test.sql"
run_sql < "supabase/rollback/20261206230919_gasbola_go_live_direct_write_guard_rollback.sql"
run_sql < "$onboarding/test.sql"
run_sql < "supabase/rollback/20261206145600_gasbola_go_live_demo_guard_rollback.sql"
run_sql < "supabase/rollback/20261206133741_gasbola_canonical_club_onboarding_rollback.sql"
run_sql < "$journal/test.sql"
run_sql < "$journal/rollback.sql"
run_sql < "supabase/rollback/20261206112108_gasbola_f01_atomic_operations_and_receipt_status_rollback.sql"
