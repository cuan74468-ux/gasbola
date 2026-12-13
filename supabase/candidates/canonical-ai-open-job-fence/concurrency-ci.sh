#!/usr/bin/env bash
# Isolated CI clone only. Two live database connections; no provider, no production.
set -euo pipefail
container="${1:?container required}"
source_db="${2:?source database required}"
[[ "$source_db" == gasbola_atomic_game_ci ]] || exit 1
db=gasbola_ai_open_job_race_ci
docker exec "$container" createdb -U postgres -T "$source_db" "$db"
tmp="$(mktemp -d)"
cleanup() { docker exec "$container" dropdb -U postgres --force "$db" >/dev/null 2>&1 || true; rm -rf "$tmp"; }
trap cleanup EXIT
sql(){ docker exec -i "$container" psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
# Reuse the setup of the already-tested canonical fixture in the disposable clone.
fixture=supabase/candidates/canonical-ai-open-job-fence/test.sql
awk '/^SET LOCAL ROLE authenticated;/{exit}{print}' "$fixture" | { cat; printf 'COMMIT;\n'; } | sql
run_race(){
 local kind="$1" first="$2" second="$3" index="$4" a="gb-ai-${1}-a" b="gb-ai-${1}-b"
 sql >"$tmp/$a.log" 2>&1 <<SQL &
SET application_name='$a';
SET statement_timeout='20s';
BEGIN;
SET LOCAL ROLE $( [[ "$kind" == text ]] && echo authenticated || echo service_role );
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT $first;
SELECT pg_sleep(5);
COMMIT;
SQL
 local p1=$! ready=0 p2 waiting=0
 for i in $(seq 1 40); do
  if [[ "$(sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='$a' AND wait_event='PgSleep'")" == 1 ]]; then ready=1; break; fi
  sleep .1
 done
 if [[ "$ready" != 1 ]]; then wait "$p1" || true; cat "$tmp/$a.log"; echo 'AI_RACE_FIRST_NOT_READY'; exit 1; fi
 sql >"$tmp/$b.log" 2>&1 <<SQL &
SET application_name='$b';
SET statement_timeout='20s';
BEGIN;
SET LOCAL ROLE $( [[ "$kind" == text ]] && echo authenticated || echo service_role );
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO \$race\$ DECLARE c text; BEGIN
 BEGIN PERFORM $second; RAISE EXCEPTION 'AI_RACE_DUPLICATE_ACCEPTED';
 EXCEPTION WHEN unique_violation THEN GET STACKED DIAGNOSTICS c=CONSTRAINT_NAME; IF c<>'$index' THEN RAISE;END IF;END;
END \$race\$;
COMMIT;
SQL
 p2=$!
 for i in $(seq 1 40); do
  if [[ "$(sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='$b' AND wait_event_type='Lock'")" == 1 ]]; then waiting=1; break; fi
  sleep .1
 done
 wait "$p1" || { cat "$tmp/$a.log"; exit 1; }
 wait "$p2" || { cat "$tmp/$b.log"; exit 1; }
 [[ "$waiting" == 1 ]] || { cat "$tmp/$b.log"; echo 'AI_RACE_NO_OVERLAP'; exit 1; }
}
run_race text \
 "public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000021','identity.playerBio',null,repeat('a',64),3,1,50,20)" \
 "public.reserve_ai_gateway_job('69700000-0000-4000-8000-000000000022','identity.playerBio',null,repeat('b',64),3,1,50,20)" ai_text_one_open_scope_idx
run_race media \
 "public.reserve_ai_media_job('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000001','69700000-0000-4000-8000-000000000023','identity.photo',null,repeat('c',64),3,1,50,40)" \
 "public.reserve_ai_media_job('19700000-0000-4000-8000-000000000001','29700000-0000-4000-8000-000000000002','69700000-0000-4000-8000-000000000024','identity.photo',null,repeat('d',64),3,1,50,40)" ai_media_one_open_scope_idx
sql -Atc "SELECT (SELECT count(*) FROM gasbola_private.ai_gateway_jobs)=1 AND (SELECT count(*) FROM gasbola_private.ai_media_jobs)=1 AND (SELECT held FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001')=60 AND (SELECT available FROM gasbola_private.ai_credit_account WHERE actor_id='19700000-0000-4000-8000-000000000001')=40 AND (SELECT count(*) FROM gasbola_private.ai_credit_event WHERE kind='HOLD')=2" | grep -qx t
echo 'CANONICAL_AI_TWO_CONNECTION_RACE_PASS'
