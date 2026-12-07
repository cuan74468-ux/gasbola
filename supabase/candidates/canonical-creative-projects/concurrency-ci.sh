#!/usr/bin/env bash
set -euo pipefail
container="$1"
source_db="$2"
db=gasbola_creative_race_ci
docker exec "$container" createdb -U postgres -T "$source_db" "$db"
run_sql(){ docker exec -i "$container" psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
run_sql <<'SQL'
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES('19700000-0000-4000-8000-000000000001','authenticated','authenticated','creative-race@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000001',now()+interval '1 hour');
SQL
run_sql <<'SQL' &
SET application_name='gb-creative-race-a';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT public.creative_project_command(NULL,'59700000-0000-4000-8000-000000000001','SAVE',0,'Winner A','{"version":1,"width":1080,"height":1350,"ratio":"4:5","background":"#123456","demo":false,"layers":[]}',NULL);
SELECT pg_sleep(8);
COMMIT;
SQL
first=$!
ready=0
for i in $(seq 1 60); do
 if [[ "$(run_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-creative-race-a' AND wait_event='PgSleep'")" == 1 ]]; then ready=1; break; fi
 sleep 0.1
done
[[ "$ready" == 1 ]] || { wait "$first"; echo 'CREATIVE_RACE_NOT_READY'; exit 1; }
run_sql <<'SQL' &
SET application_name='gb-creative-race-b';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $race$ DECLARE r jsonb;BEGIN
 BEGIN PERFORM public.creative_project_command(NULL,'59700000-0000-4000-8000-000000000001','SAVE',0,'Loser B','{"version":1,"width":1080,"height":1350,"ratio":"4:5","background":"#abcdef","demo":false,"layers":[]}',NULL);RAISE EXCEPTION 'CREATIVE_RACE_STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 r:=public.creative_project_command(NULL,'59700000-0000-4000-8000-000000000001','GET',NULL,NULL,NULL,NULL);
 IF r->>'revision' IS DISTINCT FROM '1' OR r->>'title' IS DISTINCT FROM 'Winner A' OR r->'document'->>'background' IS DISTINCT FROM '#123456' THEN RAISE EXCEPTION 'CREATIVE_RACE_DATA_LOST';END IF;
END $race$;
COMMIT;
SQL
second=$!
waiting=0
for i in $(seq 1 60); do
 if [[ "$(run_sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-creative-race-b' AND wait_event_type='Lock'")" == 1 ]]; then waiting=1; break; fi
 sleep 0.1
done
wait "$first"
wait "$second"
[[ "$waiting" == 1 ]] || { echo 'CREATIVE_RACE_NO_OVERLAP'; exit 1; }
docker exec "$container" dropdb -U postgres "$db"
echo 'CREATIVE_CONCURRENT_SAVE_PASS'
