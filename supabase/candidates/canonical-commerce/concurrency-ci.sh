#!/usr/bin/env bash
# Isolated CI database only; caller owns the disposable database and drops it.
set -euo pipefail
container="$1"
db="$2"
[[ "$db" == gasbola_business_race_ci ]] || exit 1
sql(){ docker exec -i "$container" psql -X -U postgres -d "$db" -v ON_ERROR_STOP=1 "$@"; }
sql < supabase/candidates/canonical-commerce/apply.sql
sql <<'SQL'
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
 ('19100000-0000-4000-8000-000000000001','authenticated','authenticated','commerce-race-owner@example.invalid',false),
 ('19100000-0000-4000-8000-000000000002','authenticated','authenticated','commerce-race-a@example.invalid',false),
 ('19100000-0000-4000-8000-000000000003','authenticated','authenticated','commerce-race-b@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('29100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000002','19100000-0000-4000-8000-000000000002',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000003','19100000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39100000-0000-4000-8000-000000000001','Commerce race fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
 ('49100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001','OWNER','APPROVED'),
 ('49100000-0000-4000-8000-000000000002','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000002','MEMBER','APPROVED'),
 ('49100000-0000-4000-8000-000000000003','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000003','MEMBER','APPROVED');
INSERT INTO gasbola_private.commerce_club_access(club_id,enabled) VALUES('39100000-0000-4000-8000-000000000001',true);
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE r jsonb; c uuid:='39100000-0000-4000-8000-000000000001'; BEGIN
 r:=public.manage_club_commerce(c,gen_random_uuid(),'CREATE',NULL,0,'{"category":"MERCHANDISE","title":"Last unit","unitPrice":10000,"capacity":1}');
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'PUBLISH',(r->>'id')::uuid,1,'{}');
END $$;
COMMIT;
SQL
offer="$(sql -Atc "SELECT id FROM gasbola_private.commerce_offers WHERE club_id='39100000-0000-4000-8000-000000000001'")"
[[ "$offer" =~ ^[0-9a-f-]{36}$ ]]
sql -v offer="$offer" <<'SQL' &
SET application_name='gb-commerce-race-a';
BEGIN;
SET LOCAL statement_timeout='30s';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
SELECT set_config('commerce.test.offer',:'offer',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.manage_club_commerce('39100000-0000-4000-8000-000000000001','59100000-0000-4000-8000-000000000001','ORDER',current_setting('commerce.test.offer')::uuid,2,'{"quantity":1,"expectedUnitPrice":10000}');
 IF r->>'status' IS DISTINCT FROM 'UNPAID' THEN RAISE EXCEPTION 'COMMERCE_WINNER_INVALID'; END IF;
END $$;
SELECT pg_sleep(8);
COMMIT;
SQL
first=$!
ready=0
for i in $(seq 1 60); do
 if [[ "$(sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-commerce-race-a' AND wait_event='PgSleep'")" == 1 ]]; then ready=1; break; fi
 sleep 0.1
done
if [[ "$ready" != 1 ]]; then wait "$first"; echo 'COMMERCE_RACE_FIRST_NOT_READY'; exit 1; fi
sql -v offer="$offer" <<'SQL' &
SET application_name='gb-commerce-race-b';
BEGIN;
SET LOCAL statement_timeout='30s';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000003","session_id":"29100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
SELECT set_config('commerce.test.offer',:'offer',true);
DO $$ DECLARE r jsonb; c uuid:='39100000-0000-4000-8000-000000000001'; BEGIN
 BEGIN
  PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',current_setting('commerce.test.offer')::uuid,2,'{"quantity":1,"expectedUnitPrice":10000}');
  RAISE EXCEPTION 'COMMERCE_OVERBOOK';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'CAPACITY_UNAVAILABLE' THEN RAISE; END IF; END;
 r:=public.get_club_commerce(c,0,0);
 IF jsonb_array_length(r->'orders')<>0 OR r->'offers'->0->>'remaining' IS DISTINCT FROM '0' THEN RAISE EXCEPTION 'COMMERCE_MEMBER_SCOPE'; END IF;
END $$;
COMMIT;
SQL
second=$!
waiting=0
for i in $(seq 1 60); do
 if [[ "$(sql -Atc "SELECT count(*) FROM pg_stat_activity WHERE application_name='gb-commerce-race-b' AND wait_event_type='Lock'")" == 1 ]]; then waiting=1; break; fi
 sleep 0.1
done
wait "$first"
wait "$second"
[[ "$waiting" == 1 ]] || { echo 'COMMERCE_RACE_NO_OVERLAP'; exit 1; }
sql -Atc "SELECT count(*)=1 AND sum(quantity)=1 AND sum(amount)=10000 FROM gasbola_private.commerce_orders WHERE club_id='39100000-0000-4000-8000-000000000001'" | grep -qx t
sql -v offer="$offer" <<'SQL'
UPDATE public.club_memberships SET status='INACTIVE' WHERE id='49100000-0000-4000-8000-000000000002';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
SELECT set_config('commerce.test.offer',:'offer',true);
DO $$ DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; BEGIN
 BEGIN PERFORM public.get_club_commerce(c,0,0); RAISE EXCEPTION 'REVOKED_READ'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 BEGIN PERFORM public.manage_club_commerce(c,'59100000-0000-4000-8000-000000000001','ORDER',current_setting('commerce.test.offer')::uuid,2,'{"quantity":1,"expectedUnitPrice":10000}'); RAISE EXCEPTION 'REVOKED_REPLAY'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
END $$;
COMMIT;
BEGIN ISOLATION LEVEL REPEATABLE READ;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000003","session_id":"29100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
SELECT set_config('commerce.test.offer',:'offer',true);
DO $$ BEGIN
 BEGIN PERFORM public.manage_club_commerce('39100000-0000-4000-8000-000000000001',gen_random_uuid(),'ORDER',current_setting('commerce.test.offer')::uuid,2,'{"quantity":1,"expectedUnitPrice":10000}'); RAISE EXCEPTION 'ISOLATION_ACCEPTED'; EXCEPTION WHEN SQLSTATE '25000' THEN IF SQLERRM<>'COMMERCE_ISOLATION_REQUIRED' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
SQL
sql -Atc "SELECT count(*)=0 FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001'" | grep -qx t
echo 'CANONICAL_COMMERCE_CONCURRENT_LAST_UNIT_AND_REVOCATION_PASS'

# Real transaction boundaries, same disposable CI database. Ledger receipt uses
# its own committed request, not a modified fixture timestamp or direct write.
order="$(sql -Atc "SELECT id FROM gasbola_private.commerce_orders WHERE club_id='39100000-0000-4000-8000-000000000001'")"
[[ "$order" =~ ^[0-9a-f-]{36}$ ]]
sql -v order="$order" <<'SQL'
INSERT INTO public.club_dues_cycles(id,club_id,starts_on,ends_on,fee_idr,goalkeeper_free,created_by)
VALUES('69100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','2026-12-01','2026-12-31',0,false,'19100000-0000-4000-8000-000000000001');
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT set_config('commerce.test.order',:'order',true);
DO $income$ DECLARE a jsonb; j jsonb; BEGIN
 a:=jsonb_build_object('p_club','39100000-0000-4000-8000-000000000001','p_request','79100000-0000-4000-8000-000000000001','p_action','INCOME','p_payload',jsonb_build_object('cycle','69100000-0000-4000-8000-000000000001','amount',10000,'title','Commerce '||current_setting('commerce.test.order')));
 j:=public.matchday_recovery_reserve('manage_club_finance',a);
 IF j->>'status' IS DISTINCT FROM 'PENDING' THEN RAISE EXCEPTION 'COMMERCE_FINANCE_RESERVE'; END IF;
 j:=public.matchday_recovery_execute('manage_club_finance',a);
 IF j->>'status' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'COMMERCE_FINANCE_COMMIT'; END IF;
END $income$;
COMMIT;
SQL
entry="$(sql -Atc "SELECT id FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001' AND entry_kind='MANUAL_INCOME'")"
[[ "$entry" =~ ^[0-9a-f-]{36}$ ]]
sql -v order="$order" -v entry="$entry" <<'SQL'
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
SELECT set_config('commerce.test.order',:'order',true);
SELECT set_config('commerce.test.entry',:'entry',true);
DO $link$ DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; q uuid:=current_setting('commerce.test.order')::uuid; r jsonb; BEGIN
 BEGIN
  PERFORM public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,1,'{"reason":"Cancel before reconciliation"}');
  RAISE EXCEPTION 'UNLINKED_PAID_ORDER_CANCELLED';
 EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'COMMERCE_RECEIPT_RECONCILIATION_REQUIRED' THEN RAISE; END IF; END;
 r:=public.manage_club_commerce(c,gen_random_uuid(),'LINK_RECEIPT',q,1,jsonb_build_object('entryId',current_setting('commerce.test.entry')));
 IF r->>'revision' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'COMMERCE_LINK_REVISION'; END IF;
 r:=public.get_club_commerce(c,0,0);
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'orders') x WHERE x->>'id'=q::text AND x->>'invoice_status'='PAID') THEN RAISE EXCEPTION 'COMMERCE_LINK_PROJECTION'; END IF;
END $link$;
COMMIT;
SQL
sql -Atc "SELECT (SELECT count(*) FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001')=1 AND (SELECT count(*) FROM gasbola_private.commerce_settlement_links WHERE club_id='39100000-0000-4000-8000-000000000001')=1 AND (SELECT sum(amount_idr) FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001')=10000" | grep -qx t
echo 'CANONICAL_COMMERCE_COMMITTED_RECEIPT_AND_CANCEL_GUARD_PASS'
