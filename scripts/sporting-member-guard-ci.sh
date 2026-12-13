#!/usr/bin/env bash
# NEW | Run exclusively against the PostgreSQL service container created by CI.
set -euo pipefail
container="${1:?CI service container ID required}"
db=gasbola_sporting_guard_ci
docker exec "$container" createdb -U postgres "$db"
run_sql() { docker exec -i "$container" psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
guard='supabase/migrations/20261206110657_gasbola_sporting_member_read_guard.sql'
rollback='supabase/rollback/20261206110657_gasbola_sporting_member_read_guard_rollback.sql'
run_sql < scripts/sporting-member-guard-ci-bootstrap.sql
for f in supabase/migrations/*.sql; do
  if [[ "$f" == "supabase/migrations/20261208110201_canonical_creative_projects.sql" ]]; then continue; fi
  # Later platform and AI migrations have dedicated chronological replay tests.
  if [[ "$f" == "supabase/migrations/20261212230612_gasbola_canonical_jersey_admission_default_off.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261208121932_gasbola_canonical_platform_console_and_service_entitlement.sql" || "$f" == "supabase/migrations/20261208123936_gasbola_canonical_ai_default_setup.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261208133757_gasbola_canonical_admin_closure.sql" ]]; then continue; fi
  # Admin edit depends on platform_control_read; replayed and rolled back in ci-postgres-recovery.sh.
  if [[ "$f" == "supabase/migrations/20261210084529_gasbola_canonical_platform_club_edit_default_off.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261210121122_gasbola_canonical_club_suspension_preflight_default_off.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261210123846_gasbola_canonical_suspension_owner_guard.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261210134645_gasbola_canonical_suspension_recovery_scope.sql" ]]; then continue; fi
  # The fenced recovery step replays the STEP-18 bundle after its prerequisites.
  if [[ "$f" == "supabase/migrations/20261211061826_gasbola_step18_canonical_club_lifecycle_default_off.sql" || "$f" == "supabase/migrations/20261211105235_gasbola_step18_storage_operation_restrictive_policies.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261209000353_gasbola_canonical_build_first.sql" ]]; then continue; fi
  if [[ "$f" == "supabase/migrations/20261209015751_gasbola_canonical_club_cover.sql" ]]; then continue; fi
  # Direct-RPC regressions run before the journal revokes their execute grants.
  if [[ "$f" == "$guard" || "$f" == "supabase/migrations/20261206115539_gasbola_f01_server_recovery_journal.sql" || "$f" == "supabase/migrations/20261206133741_gasbola_canonical_club_onboarding.sql" || "$f" == "supabase/migrations/20261206145600_gasbola_go_live_demo_guard.sql" || "$f" == "supabase/migrations/20261206230919_gasbola_go_live_direct_write_guard.sql" || "$f" == "supabase/migrations/20261207020915_gasbola_canonical_finance_journal.sql" || "$f" == "supabase/migrations/20261207023738_gasbola_canonical_open_mabar_journal.sql" || "$f" == "supabase/migrations/20261207033608_gasbola_canonical_integration_control.sql" || "$f" == "supabase/migrations/20261207034725_gasbola_canonical_club_defaults.sql" || "$f" == "supabase/migrations/20261207041057_gasbola_canonical_player_bio.sql" || "$f" == "supabase/migrations/20261207074316_gasbola_canonical_social_profiles.sql" || "$f" == "supabase/migrations/20261207074340_gasbola_canonical_ai_production_engine.sql" ]]; then continue; fi
  printf 'Replay %s\n' "$f"
  run_sql < "$f"
done
# Deterministic catalog snapshot verifies rollback restores policy definitions,
# grants and helper absence, not merely that DROP statements succeeded.
snapshot() {
  run_sql -At -c "select row_to_json(p)::text from pg_policies p order by schemaname,tablename,policyname; select n.nspname||'.'||c.relname||':'||coalesce(c.relacl::text,'') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','gasbola_private','storage') order by 1; select coalesce(to_regprocedure('gasbola_private.is_approved_member(uuid)')::text,'ABSENT');"
}
before="$(mktemp)"; after="$(mktemp)"
trap 'rm -f "$before" "$after"' EXIT
snapshot > "$before"
run_sql < "$guard"
run_sql < 'supabase/tests/sporting_member_read_guard.sql'
run_sql < "$rollback"
snapshot > "$after"
diff -u "$before" "$after"
echo 'PASS exact policy and ACL rollback'
run_sql < "$guard"
# Existing SQL tests are unmodified; fail visibly on any regression.
failed=0
for f in supabase/tests/*.sql; do
  printf 'Regression %s\n' "$f"
  if ! run_sql < "$f"; then failed=1; printf 'FAILED %s\n' "$f"; fi
done
test "$failed" = 0
echo 'PASS isolated sporting guard and SQL regression suite'
