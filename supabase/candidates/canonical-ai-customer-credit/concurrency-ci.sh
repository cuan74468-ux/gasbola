#!/usr/bin/env bash
# Run only on a disposable copy of the CI database, never against a hosted service.
set -euo pipefail
container="${1:?CI container required}"
[[ "${2:-}" == gasbola_atomic_game_ci ]] || exit 1
db=gasbola_credit_allocation_ci
dir=supabase/candidates/canonical-ai-customer-credit
tmp="$(mktemp -d)"
docker exec "$container" createdb -U postgres -T "$2" "$db"
cleanup(){ docker exec "$container" dropdb -U postgres --force "$db" || true; rm -rf "$tmp"; }
trap cleanup EXIT
sql(){ docker exec -i "$container" psql -X -qAt -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
sql < "$dir/fixture.sql"
sql -c 'UPDATE gasbola_private.ai_customer_credit_policy SET enabled=true'
grant_call(){
 printf "public.grant_ai_customer_credit_admin('19600000-0000-4000-8000-00000000000%s','29600000-0000-4000-8000-00000000000%s','19600000-0000-4000-8000-000000000002','69600000-0000-4000-8000-00000000000%s',20,'alokasi bersamaan','{\"available\":0,\"held\":0,\"spent\":0}')" "$1" "$1" "$1"
}
first=$(grant_call 1)
other=$(grant_call 3)
# Keep A uncommitted until both an identical retry and a different admin are blocked on locks.
mkfifo "$tmp/in"
sql < "$tmp/in" > "$tmp/a" 2>&1 &
a=$!
exec 3>"$tmp/in"
echo "SET application_name='allocation-a'; BEGIN; SET LOCAL idle_in_transaction_session_timeout='30s'; SET LOCAL ROLE service_role; SELECT $first;" >&3
wait_for(){
 for _ in $(seq 1 60); do
  if [[ "$(sql -c "$1")" == t ]]; then return 0; fi
  sleep .1
 done
 cat "$tmp/a" "$tmp/b" "$tmp/c" 2>/dev/null || true
 exit 1
}
wait_for "SELECT EXISTS(SELECT FROM pg_stat_activity WHERE application_name='allocation-a' AND state='idle in transaction' AND query LIKE '%grant_ai_customer_credit_admin%')"
sql > "$tmp/b" 2>&1 <<SQL &
SET application_name='allocation-b';
SET statement_timeout='25s';
SET ROLE service_role;
DO \$test\$ BEGIN
 BEGIN PERFORM $other; RAISE EXCEPTION 'CREDIT_STALE_ACCEPTED';
 EXCEPTION WHEN serialization_failure THEN IF SQLERRM<>'AI_CREDIT_STALE' THEN RAISE; END IF; END;
END \$test\$;
SQL
b=$!
sql -c "SET application_name='allocation-c'; SET statement_timeout='25s'; SET ROLE service_role; SELECT $first;" > "$tmp/c" 2>&1 &
c=$!
wait_for "SELECT count(*)=2 FROM pg_stat_activity WHERE application_name IN ('allocation-b','allocation-c') AND cardinality(pg_blocking_pids(pid))>0"
echo 'COMMIT;' >&3
exec 3>&-
wait "$a" && wait "$b" && wait "$c" || { cat "$tmp/a" "$tmp/b" "$tmp/c"; exit 1; }
cmp "$tmp/a" "$tmp/c"
sql -c "SELECT (SELECT count(*) FROM gasbola_private.ai_customer_credit_audit)=1
 AND (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE kind='GRANT')=1
 AND (SELECT available=20 AND held=0 AND spent=0 FROM gasbola_private.ai_credit_account
 WHERE actor_id='19600000-0000-4000-8000-000000000002')" | grep -qx t
sql -c 'UPDATE gasbola_private.ai_customer_credit_policy SET enabled=false'
if sql < "$dir/rollback.sql" > "$tmp/refused" 2>&1; then exit 1; fi
grep -q 'AI_CUSTOMER_CREDIT_RETAIN' "$tmp/refused"
sql -c 'SELECT count(*) FROM gasbola_private.ai_customer_credit_audit' | grep -qx 1
echo 'CANONICAL_CUSTOMER_CREDIT_THREE_CONNECTIONS_PASS'
