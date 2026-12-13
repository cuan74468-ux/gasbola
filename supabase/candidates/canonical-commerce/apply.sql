-- Candidate only. No club is enabled by installation. No payment or cash mutation.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.commerce_club_access(
 club_id uuid PRIMARY KEY REFERENCES public.clubs(id) ON DELETE RESTRICT,
 enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE gasbola_private.commerce_offers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE RESTRICT,
 category text NOT NULL CHECK(category IN ('MERCHANDISE','ACADEMY','VENUE')),
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 2 AND 80),
 unit_price integer NOT NULL CHECK(unit_price BETWEEN 0 AND 10000000),
 capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 10000),
 status text NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','ARCHIVED')),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(club_id,id)
);
CREATE TABLE gasbola_private.commerce_orders(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 club_id uuid NOT NULL,
 offer_id uuid NOT NULL,
 buyer_membership_id uuid NOT NULL REFERENCES public.club_memberships(id) ON DELETE RESTRICT,
 offer_title text NOT NULL,
 category text NOT NULL CHECK(category IN ('MERCHANDISE','ACADEMY','VENUE')),
 offer_revision bigint NOT NULL CHECK(offer_revision>0),
 unit_price integer NOT NULL CHECK(unit_price BETWEEN 0 AND 10000000),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 10000),
 amount bigint GENERATED ALWAYS AS (unit_price::bigint*quantity) STORED,
 status text NOT NULL CHECK(status IN ('UNPAID','NO_PAYMENT_REQUIRED','CANCELLED')),
 revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 cancelled_at timestamptz,
 cancelled_by uuid,
 cancel_reason text,
 fulfilled_at timestamptz,
 fulfilled_by uuid,
 fulfillment_note text,
 UNIQUE(club_id,id),
 CHECK(amount<=10000000),
 CHECK((fulfilled_at IS NULL AND fulfilled_by IS NULL AND fulfillment_note IS NULL) OR
       (fulfilled_at IS NOT NULL AND fulfilled_by IS NOT NULL AND char_length(btrim(fulfillment_note)) BETWEEN 3 AND 180 AND status<>'CANCELLED')),
 FOREIGN KEY(club_id,offer_id) REFERENCES gasbola_private.commerce_offers(club_id,id) ON DELETE RESTRICT,
 CHECK((status='CANCELLED' AND cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND char_length(cancel_reason) BETWEEN 3 AND 180) OR
       (status<>'CANCELLED' AND cancelled_at IS NULL AND cancelled_by IS NULL AND cancel_reason IS NULL)),
 CHECK(status='CANCELLED' OR (status='UNPAID' AND unit_price>0) OR (status='NO_PAYMENT_REQUIRED' AND unit_price=0))
);
CREATE INDEX commerce_orders_offer_idx ON gasbola_private.commerce_orders(club_id,offer_id,status);
CREATE INDEX commerce_orders_buyer_idx ON gasbola_private.commerce_orders(club_id,buyer_membership_id,created_at DESC,id);
CREATE TABLE gasbola_private.commerce_receipts(
 club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL,
 request_id uuid NOT NULL,
 command jsonb NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(club_id,actor_id,request_id)
);
-- Links existing, immutable manual income; never inserts another cash entry.
CREATE TABLE gasbola_private.commerce_settlement_links(
 club_id uuid NOT NULL,
 order_id uuid NOT NULL,
 entry_id uuid PRIMARY KEY,
 cycle_id uuid NOT NULL,
 linked_by uuid NOT NULL,
 linked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(club_id,order_id) REFERENCES gasbola_private.commerce_orders(club_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(club_id,cycle_id,entry_id) REFERENCES public.club_cash_entries(club_id,cycle_id,id) ON DELETE RESTRICT
);
CREATE INDEX commerce_settlement_order_idx ON gasbola_private.commerce_settlement_links(club_id,order_id);
ALTER TABLE gasbola_private.commerce_settlement_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.commerce_settlement_links FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE gasbola_private.commerce_club_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.commerce_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.commerce_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.commerce_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.commerce_club_access,gasbola_private.commerce_offers,gasbola_private.commerce_orders,gasbola_private.commerce_receipts FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION gasbola_private.commerce_actor(p_club uuid,p_write boolean) RETURNS public.club_memberships
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); m public.club_memberships%ROWTYPE;
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501'; END IF;
 IF p_write AND NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 -- Keep the club and membership stable throughout the command, including receipt replay.
 SELECT cm.* INTO m FROM public.club_memberships cm JOIN public.clubs c ON c.id=cm.club_id
 WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND cm.user_id=actor AND cm.status='APPROVED'
 FOR SHARE OF c,cm;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM gasbola_private.commerce_club_access WHERE club_id=p_club AND enabled FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'COMMERCE_DISABLED' USING ERRCODE='42501'; END IF;
 RETURN m;
END $$;

CREATE FUNCTION gasbola_private.commerce_settlement_state(p_club uuid,p_order uuid) RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $commerce_state$
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM gasbola_private.commerce_settlement_links l
  WHERE l.club_id=p_club AND l.order_id=p_order
  AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=l.club_id AND r.reversal_of=l.entry_id)
 ) THEN 'RECORDED' WHEN EXISTS(
  SELECT 1 FROM gasbola_private.commerce_settlement_links l WHERE l.club_id=p_club AND l.order_id=p_order
 ) THEN 'REVERSED' ELSE 'NONE' END
$commerce_state$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_settlement_state(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
-- Extend lifecycle protection without rewriting an already installed migration.
-- The existing transition holds the global exclusive gate and the club row.
-- Commerce obligations must be checked even when Commerce access is disabled.
CREATE FUNCTION gasbola_private.commerce_lifecycle_obligations(p_club uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $commerce_obligations$
 SELECT jsonb_build_object(
  'commercePendingRequests',(SELECT count(*) FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.result->>'state'='PENDING'),
  'commerceOpenOrders',(SELECT count(*) FROM gasbola_private.commerce_orders q WHERE q.club_id=p_club AND q.status<>'CANCELLED'
   AND (q.fulfilled_at IS NULL OR (q.amount>0 AND gasbola_private.commerce_settlement_state(q.club_id,q.id)<>'RECORDED'))),
  'commerceUnlinkedReceipts',(SELECT count(*) FROM public.club_cash_entries e WHERE e.club_id=p_club AND e.entry_kind='MANUAL_INCOME'
   AND e.direction='IN' AND e.title LIKE 'Commerce %'
   AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=e.club_id AND r.reversal_of=e.id)
   AND NOT EXISTS(SELECT 1 FROM gasbola_private.commerce_settlement_links l WHERE l.club_id=e.club_id AND l.entry_id=e.id)))
$commerce_obligations$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_lifecycle_obligations(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.commerce_lifecycle_guard() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $commerce_lifecycle$
BEGIN
 IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('SUSPENDED','ARCHIVED','REJECTED') THEN
  IF NOT pg_try_advisory_xact_lock(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each_text(gasbola_private.commerce_lifecycle_obligations(OLD.id)) x WHERE x.value::bigint>0)
  THEN RAISE EXCEPTION 'COMMERCE_OBLIGATIONS_REVIEW_REQUIRED' USING ERRCODE='55000'; END IF;
 END IF;
 RETURN NEW;
END $commerce_lifecycle$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_lifecycle_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER zz_commerce_lifecycle_guard BEFORE UPDATE OF status ON public.clubs
 FOR EACH ROW EXECUTE FUNCTION gasbola_private.commerce_lifecycle_guard();

-- Row-level defense in depth for all Commerce relations, including privileged
-- internal writes. The API still owns authorization and command validation.
CREATE FUNCTION gasbola_private.commerce_row_fence() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $commerce_fence$
DECLARE before_id uuid; after_id uuid; cid uuid; current_status text;
BEGIN
 IF TG_OP<>'INSERT' THEN before_id:=OLD.club_id; END IF;
 IF TG_OP<>'DELETE' THEN after_id:=NEW.club_id; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 FOR cid IN SELECT DISTINCT u.id FROM unnest(ARRAY[before_id,after_id]) u(id) WHERE u.id IS NOT NULL ORDER BY u.id LOOP
  SELECT c.status INTO current_status FROM public.clubs c WHERE c.id=cid FOR KEY SHARE NOWAIT;
  IF NOT FOUND OR current_status<>'APPROVED' THEN RAISE EXCEPTION 'COMMERCE_CLUB_READ_ONLY' USING ERRCODE='42501'; END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $commerce_fence$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_row_fence() FROM PUBLIC,anon,authenticated,service_role;
DO $commerce_triggers$
DECLARE rel regclass;
BEGIN
 FOREACH rel IN ARRAY ARRAY['gasbola_private.commerce_club_access'::regclass,'gasbola_private.commerce_offers'::regclass,
  'gasbola_private.commerce_orders'::regclass,'gasbola_private.commerce_receipts'::regclass,'gasbola_private.commerce_settlement_links'::regclass] LOOP
  EXECUTE format('CREATE TRIGGER aa_commerce_row_fence BEFORE INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION gasbola_private.commerce_row_fence()',rel);
 END LOOP;
END $commerce_triggers$;

-- One read projection shared by catalogue and independent financial reporting.
CREATE FUNCTION gasbola_private.commerce_finance_projection(p_club uuid,p_offset integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $finance_projection$
DECLARE summary jsonb; ledger jsonb; exceptions jsonb;
BEGIN
 IF p_offset IS NULL OR p_offset<0 OR p_offset>1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT jsonb_agg(to_jsonb(x) ORDER BY x.category) INTO summary FROM (
   SELECT cats.category,count(q.id) FILTER (WHERE q.status<>'CANCELLED') AS active_orders,
    count(q.id) FILTER (WHERE q.status='CANCELLED') AS cancelled_orders,
    count(q.id) FILTER (WHERE q.fulfilled_at IS NOT NULL) AS fulfilled_orders,
    coalesce(sum(q.amount) FILTER (WHERE q.status<>'CANCELLED'),0) AS order_value,
    coalesce(sum(q.amount) FILTER (WHERE q.status<>'CANCELLED' AND gasbola_private.commerce_settlement_state(q.club_id,q.id)='RECORDED'),0) AS linked_receipts,
    coalesce(sum(q.amount) FILTER (WHERE q.status<>'CANCELLED' AND gasbola_private.commerce_settlement_state(q.club_id,q.id)<>'RECORDED'),0) AS open_invoice_value
   FROM (VALUES ('ACADEMY'),('MERCHANDISE'),('VENUE')) cats(category)
   LEFT JOIN gasbola_private.commerce_orders q ON q.club_id=p_club AND q.category=cats.category
   GROUP BY cats.category
  ) x;
 -- Reconcile one canonical cash journal, not the sum of business projections.
 -- Reversed original entries and reversal rows do not count as net receipts.
 -- A manual entry without an immutable settlement link remains unattributed;
 -- labels, sponsor proposals, guest fees and provider events are not proof of cash.
 WITH cash AS (
  SELECT e.*,l.entry_id IS NOT NULL AS commerce_linked,
   e.reversal_of IS NULL AND NOT EXISTS(
    SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=e.club_id AND r.reversal_of=e.id
   ) AS active
  FROM public.club_cash_entries e
  LEFT JOIN gasbola_private.commerce_settlement_links l ON l.club_id=e.club_id AND l.entry_id=e.id
  WHERE e.club_id=p_club
 ), totals AS (
  SELECT coalesce(sum(amount_idr) FILTER(WHERE direction='IN'),0) AS cash_in,
   coalesce(sum(amount_idr) FILTER(WHERE direction='OUT'),0) AS cash_out,
   coalesce(sum(amount_idr) FILTER(WHERE active AND entry_kind='DUES_PAYMENT'),0) AS membership_receipts,
   coalesce(sum(amount_idr) FILTER(WHERE active AND entry_kind='MANUAL_INCOME' AND commerce_linked),0) AS commerce_receipts,
   coalesce(sum(amount_idr) FILTER(WHERE active AND entry_kind='MANUAL_INCOME' AND NOT commerce_linked),0) AS unattributed_receipts,
   coalesce(sum(amount_idr) FILTER(WHERE active AND entry_kind='EXPENSE'),0) AS net_expense,
   count(*) FILTER(WHERE entry_kind='REVERSAL') AS correction_count
  FROM cash
 ), dues AS (
  SELECT count(*) FILTER(WHERE d.amount_idr>0 AND NOT EXISTS(SELECT 1 FROM cash e WHERE e.active AND e.entry_kind='DUES_PAYMENT' AND e.due_id=d.id)) AS open_dues_count,
   coalesce(sum(d.amount_idr) FILTER(WHERE d.amount_idr>0 AND NOT EXISTS(SELECT 1 FROM cash e WHERE e.active AND e.entry_kind='DUES_PAYMENT' AND e.due_id=d.id)),0) AS open_dues_value
  FROM public.club_dues d WHERE d.club_id=p_club
 )
 SELECT to_jsonb(t)||to_jsonb(d)||jsonb_build_object(
  'cash_balance',t.cash_in-t.cash_out,
  'net_receipts',t.membership_receipts+t.commerce_receipts+t.unattributed_receipts,
  'reconciled',(t.cash_in-t.cash_out=t.membership_receipts+t.commerce_receipts+t.unattributed_receipts-t.net_expense)
   AND t.commerce_receipts=(SELECT coalesce(sum((v->>'linked_receipts')::bigint),0) FROM jsonb_array_elements(summary) v)
 ) INTO ledger FROM totals t CROSS JOIN dues d;
 -- Exceptions are evidence from the journal, not inferred business revenue.
 -- Include all active manual receipts when counting duplicate references, even
 -- if one has already been linked. Only unlinked entries appear in the queue.
 WITH active_receipts AS (
  SELECT e.id,e.title,e.amount_idr,e.recorded_at,count(*) OVER(PARTITION BY e.title) AS reference_count
  FROM public.club_cash_entries e
  WHERE e.club_id=p_club AND e.entry_kind='MANUAL_INCOME' AND e.direction='IN'
   AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=e.club_id AND r.reversal_of=e.id)
 ), pending AS (
  SELECT e.id,e.title,e.amount_idr,e.recorded_at,q.id AS order_id,
   CASE WHEN q.id IS NULL THEN CASE WHEN e.title LIKE 'Commerce %' THEN 'UNKNOWN_ORDER' ELSE 'UNATTRIBUTED' END
    WHEN q.status='CANCELLED' THEN 'CANCELLED_ORDER'
    WHEN q.amount=0 THEN 'FREE_ORDER'
    WHEN gasbola_private.commerce_settlement_state(q.club_id,q.id)='RECORDED' THEN 'ALREADY_SETTLED'
    WHEN e.reference_count<>1 THEN 'DUPLICATE_REFERENCE'
    WHEN e.amount_idr<>q.amount OR e.recorded_at<q.created_at THEN 'RECEIPT_MISMATCH'
    ELSE 'LINK_REQUIRED' END AS reason
  FROM active_receipts e
  LEFT JOIN gasbola_private.commerce_orders q ON q.club_id=p_club AND e.title='Commerce '||q.id::text
  WHERE NOT EXISTS(SELECT 1 FROM gasbola_private.commerce_settlement_links l WHERE l.entry_id=e.id)
 ), queue AS (
  SELECT count(*) AS receipt_count,coalesce(sum(amount_idr),0) AS receipt_value,
   count(*) FILTER(WHERE reason='LINK_REQUIRED') AS link_required_count,
   count(*) FILTER(WHERE reason NOT IN ('LINK_REQUIRED','UNATTRIBUTED')) AS receipt_review_count
  FROM pending
 ), obligations AS (
  SELECT count(*) FILTER(WHERE q.amount>0 AND q.fulfilled_at IS NOT NULL AND gasbola_private.commerce_settlement_state(q.club_id,q.id)<>'RECORDED') AS fulfilled_unpaid_count,
   coalesce(sum(q.amount) FILTER(WHERE q.amount>0 AND q.fulfilled_at IS NOT NULL AND gasbola_private.commerce_settlement_state(q.club_id,q.id)<>'RECORDED'),0) AS fulfilled_unpaid_value,
   count(*) FILTER(WHERE q.amount>0 AND q.fulfilled_at IS NULL AND gasbola_private.commerce_settlement_state(q.club_id,q.id)='RECORDED') AS paid_unfulfilled_count
  FROM gasbola_private.commerce_orders q WHERE q.club_id=p_club AND q.status<>'CANCELLED'
 )
 SELECT to_jsonb(queue)||to_jsonb(obligations)||jsonb_build_object('receipts',(
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.recorded_at DESC,x.id),'[]'::jsonb)
  FROM (SELECT id,title,amount_idr,recorded_at,order_id,reason FROM pending ORDER BY recorded_at DESC,id LIMIT 50 OFFSET p_offset) x
 ),'more_receipts',queue.receipt_count>p_offset::bigint+50) INTO exceptions FROM queue CROSS JOIN obligations;
 RETURN jsonb_build_object('summary',summary,'ledger',ledger,'exceptions',exceptions);
END $finance_projection$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_finance_projection(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
-- Independent read: no Commerce access or paid entitlement prerequisite.
CREATE FUNCTION gasbola_private.club_business_finance(p_club uuid,p_offset integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $business_finance$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); m public.club_memberships%ROWTYPE;
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 SELECT cm.* INTO m FROM public.club_memberships cm JOIN public.clubs c ON c.id=cm.club_id
 WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND cm.user_id=actor AND cm.status='APPROVED' AND cm.role IN ('OWNER','TREASURER')
 FOR SHARE OF c,cm;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('commerce:'||p_club::text,0));
 -- Domain evidence is not a second cash journal. Never infer attribution
 -- from a payment event, offer, participation, or free-text cash entry title.
 RETURN jsonb_build_object('contract','GASBOLA_BUSINESS_FINANCE_V1','clubId',p_club,'offset',p_offset,'paymentEnabled',false,
 'attribution',jsonb_build_object(
  'membership','JOURNAL_LINKED','commerce','JOURNAL_LINKED',
  'openMabar','EXTERNAL_EVIDENCE_ONLY','sponsorship','NOT_JOURNAL_LINKED','competition','NOT_JOURNAL_LINKED',
  'externalEvents',(SELECT jsonb_build_object(
   'verified_count',count(*) FILTER(WHERE e.kind='MANUAL_VERIFIED'),
   'verified_value',coalesce(sum(e.amount_idr) FILTER(WHERE e.kind='MANUAL_VERIFIED'),0),
   'refund_count',count(*) FILTER(WHERE e.kind='REFUND_RECORDED'),
   'refund_value',coalesce(sum(e.amount_idr) FILTER(WHERE e.kind='REFUND_RECORDED'),0),
   'late_received_count',count(*) FILTER(WHERE e.kind='LATE_RECEIVED'),
   'late_received_value',coalesce(sum(e.amount_idr) FILTER(WHERE e.kind='LATE_RECEIVED'),0),
   'late_refund_count',count(*) FILTER(WHERE e.kind='LATE_REFUND_RECORDED'),
   'late_refund_value',coalesce(sum(e.amount_idr) FILTER(WHERE e.kind='LATE_REFUND_RECORDED'),0))
   FROM gasbola_private.paid_mabar_payment_events e WHERE e.club_id=p_club),
  'includedInCash',false))||gasbola_private.commerce_finance_projection(p_club,p_offset);
END $business_finance$;
CREATE FUNCTION public.get_club_business_finance(p_club uuid,p_offset integer) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $business_finance_wrapper$
 SELECT gasbola_private.club_business_finance(p_club,p_offset)
$business_finance_wrapper$;
REVOKE ALL ON FUNCTION public.get_club_business_finance(uuid,integer),gasbola_private.club_business_finance(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_club_business_finance(uuid,integer),gasbola_private.club_business_finance(uuid,integer) TO authenticated;

CREATE FUNCTION gasbola_private.commerce_read(p_club uuid,p_offer_offset integer,p_order_offset integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,false); manager boolean:=m.role IN ('OWNER','TREASURER'); offers jsonb; orders jsonb; summary jsonb:=NULL; ledger jsonb:=NULL; exceptions jsonb:=NULL; report jsonb;
BEGIN
 IF p_offer_offset IS NULL OR p_order_offset IS NULL OR p_offer_offset<0 OR p_order_offset<0 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 -- Match command lock order (club/membership, then commerce). Finance holds club UPDATE.
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('commerce:'||p_club::text,0));
 SELECT coalesce(jsonb_agg(x ORDER BY x.created_at DESC,x.id),'[]') INTO offers FROM (
  SELECT o.id,o.category,o.title,o.unit_price,o.capacity,o.status,o.revision,o.created_at,
   o.capacity-coalesce((SELECT sum(q.quantity) FROM gasbola_private.commerce_orders q WHERE q.club_id=o.club_id AND q.offer_id=o.id AND q.status<>'CANCELLED'),0) AS remaining
  FROM gasbola_private.commerce_offers o WHERE o.club_id=p_club AND (manager OR o.status='ACTIVE')
  ORDER BY o.created_at DESC,o.id OFFSET p_offer_offset LIMIT 51
 ) x;
 SELECT coalesce(jsonb_agg(x ORDER BY x.created_at DESC,x.id),'[]') INTO orders FROM (
  SELECT q.id,q.offer_id,q.buyer_membership_id,q.offer_title,q.category,q.unit_price,q.quantity,q.amount,q.status,q.revision,q.created_at,q.cancelled_at,
   q.fulfilled_at,st.state AS settlement_state,
   CASE WHEN q.amount=0 THEN NULL WHEN q.status='CANCELLED' THEN 'CANCELLED' WHEN st.state='RECORDED' THEN 'PAID' ELSE 'UNPAID' END AS invoice_status,
   (q.status='CANCELLED' OR q.fulfilled_at IS NOT NULL OR st.state='RECORDED' OR rc.active_count>0) AS cancel_blocked,
   CASE WHEN NOT manager THEN NULL WHEN q.status='CANCELLED' OR q.amount=0 OR st.state='RECORDED' THEN 'NOT_APPLICABLE'
     WHEN rc.active_count=0 THEN 'NONE' WHEN rc.active_count=1 AND rc.eligible_id IS NOT NULL THEN 'ELIGIBLE' ELSE 'REVIEW' END AS receipt_state,
   CASE WHEN manager AND q.status<>'CANCELLED' AND q.amount>0 AND st.state<>'RECORDED' AND rc.active_count=1 THEN rc.eligible_id ELSE NULL END AS receipt_entry_id
  FROM gasbola_private.commerce_orders q
  CROSS JOIN LATERAL (SELECT gasbola_private.commerce_settlement_state(q.club_id,q.id) AS state) st
  CROSS JOIN LATERAL (
   SELECT count(*) AS active_count,
    min(e.id::text) FILTER (WHERE e.due_id IS NULL AND e.amount_idr=q.amount AND e.recorded_at>=q.created_at
      AND NOT EXISTS(SELECT 1 FROM gasbola_private.commerce_settlement_links l WHERE l.entry_id=e.id)) AS eligible_id
   FROM public.club_cash_entries e WHERE e.club_id=q.club_id AND e.entry_kind='MANUAL_INCOME' AND e.direction='IN'
    AND e.title='Commerce '||q.id::text
    AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=e.club_id AND r.reversal_of=e.id)
  ) rc
  WHERE q.club_id=p_club AND (manager OR q.buyer_membership_id=m.id)
  ORDER BY q.created_at DESC,q.id OFFSET p_order_offset LIMIT 51
 ) x;
 -- All orders, not the current page. Linked receipts are attribution of the
 -- existing cash journal, not additional revenue. Cancelled orders excluded from value.
 IF manager THEN
  report:=gasbola_private.commerce_finance_projection(p_club,0);
  summary:=report->'summary'; ledger:=report->'ledger'; exceptions:=report->'exceptions';
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_V1','clubId',p_club,'manage',manager,'paymentEnabled',false,'summary',summary,'ledger',ledger,'exceptions',exceptions,
  'offers',offers-50,'orders',orders-50,'moreOffers',jsonb_array_length(offers)>50,'moreOrders',jsonb_array_length(orders)>50);
END $$;

CREATE FUNCTION gasbola_private.commerce_command(p_club uuid,p_request uuid,p_action text,p_target uuid,p_expected bigint,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,true); o gasbola_private.commerce_offers%ROWTYPE; q gasbola_private.commerce_orders%ROWTYPE;
 old_command jsonb; old_result jsonb; command jsonb; result jsonb; cat text; v_title text; price integer; cap integer; qty integer; reserved bigint; reason text; cash public.club_cash_entries%ROWTYPE; settlement text; note text;
BEGIN
 IF p_request IS NULL OR p_action IS NULL OR p_expected IS NULL OR p_expected<0 OR p_expected>=9223372036854775807 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>4096
 OR p_action NOT IN ('CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL','LINK_RECEIPT','FULFILL') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action IN ('CREATE','EDIT','PUBLISH','ARCHIVE') AND m.role<>'OWNER' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action IN ('LINK_RECEIPT','FULFILL') AND m.role NOT IN ('OWNER','TREASURER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- A fixed repeatable-read snapshot can miss a reservation committed while waiting on the lock.
 -- The PostgREST command contract is READ COMMITTED only.
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 -- All commands in a club serialize, including cancellation and reservation. No external calls.
 PERFORM pg_advisory_xact_lock(hashtextextended('commerce:'||p_club::text,0));
 command:=jsonb_build_object('action',p_action,'target',p_target,'expected',p_expected,'payload',p_payload);
 SELECT r.command,r.result INTO old_command,old_result FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.actor_id=m.user_id AND r.request_id=p_request;
 IF FOUND THEN
  IF old_result->>'state'='ABANDONED' THEN RAISE EXCEPTION 'REQUEST_ABANDONED' USING ERRCODE='22023'; END IF;
  IF old_command IS DISTINCT FROM command THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  IF old_result->>'state' IS DISTINCT FROM 'PENDING' THEN RETURN old_result; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.actor_id=m.user_id AND r.request_id<>p_request AND r.result->>'state'='PENDING') THEN RAISE EXCEPTION 'COMMERCE_RECOVERY_REQUIRED' USING ERRCODE='55000'; END IF;
 IF p_action IN ('CREATE','EDIT') THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_payload))<>4 OR jsonb_typeof(p_payload->'category') IS DISTINCT FROM 'string' OR jsonb_typeof(p_payload->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(p_payload->'unitPrice') IS DISTINCT FROM 'number' OR jsonb_typeof(p_payload->'capacity') IS DISTINCT FROM 'number'
   OR p_payload->>'unitPrice' !~ '^[0-9]{1,8}$' OR p_payload->>'capacity' !~ '^[0-9]{1,5}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  cat:=p_payload->>'category';v_title:=btrim(p_payload->>'title');price:=(p_payload->>'unitPrice')::integer;cap:=(p_payload->>'capacity')::integer;
  IF cat NOT IN ('MERCHANDISE','ACADEMY','VENUE') OR char_length(v_title) NOT BETWEEN 2 AND 80 OR price NOT BETWEEN 0 AND 10000000 OR cap NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='CREATE' THEN
  IF p_target IS NOT NULL OR p_expected<>0 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  INSERT INTO gasbola_private.commerce_offers(club_id,category,title,unit_price,capacity) VALUES(p_club,cat,v_title,price,cap) RETURNING * INTO o;
 ELSIF p_action IN ('EDIT','PUBLISH','ARCHIVE','ORDER') THEN
  SELECT * INTO o FROM gasbola_private.commerce_offers WHERE club_id=p_club AND id=p_target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF o.revision<>p_expected THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
  IF p_action='EDIT' THEN
   IF o.status<>'DRAFT' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
   UPDATE gasbola_private.commerce_offers SET category=cat,title=v_title,unit_price=price,capacity=cap,revision=revision+1 WHERE id=o.id RETURNING * INTO o;
  ELSIF p_action IN ('PUBLISH','ARCHIVE') THEN
   IF p_payload<>'{}'::jsonb OR (p_action='PUBLISH' AND o.status<>'DRAFT') OR (p_action='ARCHIVE' AND o.status='ARCHIVED') THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
   UPDATE gasbola_private.commerce_offers SET status=CASE WHEN p_action='PUBLISH' THEN 'ACTIVE' ELSE 'ARCHIVED' END,revision=revision+1 WHERE id=o.id RETURNING * INTO o;
  ELSE
   IF o.status<>'ACTIVE' OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>2 OR jsonb_typeof(p_payload->'quantity') IS DISTINCT FROM 'number' OR jsonb_typeof(p_payload->'expectedUnitPrice') IS DISTINCT FROM 'number' OR p_payload->>'quantity' !~ '^[0-9]{1,5}$' OR p_payload->>'expectedUnitPrice' !~ '^[0-9]{1,8}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   qty:=(p_payload->>'quantity')::integer;
   IF (p_payload->>'expectedUnitPrice')::integer<>o.unit_price THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
   SELECT coalesce(sum(quantity),0) INTO reserved FROM gasbola_private.commerce_orders WHERE club_id=p_club AND offer_id=o.id AND status<>'CANCELLED';
   IF qty<1 OR qty>o.capacity-reserved THEN RAISE EXCEPTION 'CAPACITY_UNAVAILABLE' USING ERRCODE='22023'; END IF;
   IF qty::bigint*o.unit_price>10000000 THEN RAISE EXCEPTION 'ORDER_AMOUNT_LIMIT' USING ERRCODE='22023'; END IF;
   INSERT INTO gasbola_private.commerce_orders(club_id,offer_id,buyer_membership_id,offer_title,category,offer_revision,unit_price,quantity,status)
   VALUES(p_club,o.id,m.id,o.title,o.category,o.revision,o.unit_price,qty,CASE WHEN o.unit_price=0 THEN 'NO_PAYMENT_REQUIRED' ELSE 'UNPAID' END) RETURNING * INTO q;
  END IF;
 ELSE
  SELECT * INTO q FROM gasbola_private.commerce_orders WHERE club_id=p_club AND id=p_target FOR UPDATE;
  IF NOT FOUND OR (m.role NOT IN ('OWNER','TREASURER') AND q.buyer_membership_id<>m.id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF q.revision<>p_expected THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
  IF q.status='CANCELLED' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
  settlement:=gasbola_private.commerce_settlement_state(p_club,q.id);
  IF p_action='LINK_RECEIPT' THEN
   IF q.amount=0 OR settlement='RECORDED' OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>1 OR jsonb_typeof(p_payload->'entryId') IS DISTINCT FROM 'string' OR p_payload->>'entryId' !~ '^[0-9a-fA-F-]{36}$' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
   -- commerce_actor holds club SHARE; canonical finance_mutate needs club UPDATE.
   -- This serializes linkage against manual income/reversal without a lock upgrade.
   SELECT * INTO cash FROM public.club_cash_entries e WHERE e.club_id=p_club AND e.id=(p_payload->>'entryId')::uuid
    AND e.entry_kind='MANUAL_INCOME' AND e.direction='IN' AND e.due_id IS NULL
    AND e.amount_idr=q.amount AND e.title='Commerce '||q.id::text AND e.recorded_at>=q.created_at;
   IF NOT FOUND OR EXISTS(SELECT 1 FROM public.club_cash_entries e WHERE e.club_id=p_club AND e.reversal_of=cash.id)
    OR EXISTS(SELECT 1 FROM gasbola_private.commerce_settlement_links l WHERE l.entry_id=cash.id)
    OR (SELECT count(*) FROM public.club_cash_entries e WHERE e.club_id=p_club AND e.title='Commerce '||q.id::text AND e.entry_kind='MANUAL_INCOME' AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=p_club AND r.reversal_of=e.id))<>1
   THEN RAISE EXCEPTION 'RECEIPT_NOT_ELIGIBLE' USING ERRCODE='22023'; END IF;
   INSERT INTO gasbola_private.commerce_settlement_links(club_id,order_id,entry_id,cycle_id,linked_by) VALUES(p_club,q.id,cash.id,cash.cycle_id,m.user_id);
   UPDATE gasbola_private.commerce_orders SET revision=revision+1 WHERE id=q.id RETURNING * INTO q;
  ELSIF p_action='FULFILL' THEN
   IF q.fulfilled_at IS NOT NULL OR (q.amount>0 AND settlement<>'RECORDED') OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>1 OR jsonb_typeof(p_payload->'note') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
   note:=btrim(p_payload->>'note');
   IF char_length(note) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   UPDATE gasbola_private.commerce_orders SET fulfilled_at=clock_timestamp(),fulfilled_by=m.user_id,fulfillment_note=note,revision=revision+1 WHERE id=q.id RETURNING * INTO q;
  ELSE
   IF settlement='RECORDED' OR q.fulfilled_at IS NOT NULL OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>1 OR jsonb_typeof(p_payload->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
   -- A payment may already exist in the canonical journal but not be linked yet.
   -- Do not release capacity or cancel until the manager reconciles/corrects it.
   IF EXISTS(SELECT 1 FROM public.club_cash_entries e WHERE e.club_id=p_club
     AND e.entry_kind='MANUAL_INCOME' AND e.direction='IN' AND e.title='Commerce '||q.id::text
     AND NOT EXISTS(SELECT 1 FROM public.club_cash_entries r WHERE r.club_id=e.club_id AND r.reversal_of=e.id))
   THEN RAISE EXCEPTION 'COMMERCE_RECEIPT_RECONCILIATION_REQUIRED' USING ERRCODE='22023'; END IF;
   reason:=btrim(p_payload->>'reason');
   IF char_length(reason) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   UPDATE gasbola_private.commerce_orders SET status='CANCELLED',cancelled_at=clock_timestamp(),cancelled_by=m.user_id,cancel_reason=reason,revision=revision+1 WHERE id=q.id RETURNING * INTO q;
  END IF;
 END IF;
 result:=jsonb_build_object('contract','GASBOLA_COMMERCE_V1','clubId',p_club,'requestId',p_request,'paymentEnabled',false,
  'id',CASE WHEN p_action IN ('ORDER','CANCEL','LINK_RECEIPT','FULFILL') THEN q.id ELSE o.id END,
  'revision',CASE WHEN p_action IN ('ORDER','CANCEL','LINK_RECEIPT','FULFILL') THEN q.revision ELSE o.revision END,
  'status',CASE WHEN p_action IN ('ORDER','CANCEL','LINK_RECEIPT','FULFILL') THEN q.status ELSE o.status END,
  'amount',CASE WHEN p_action IN ('ORDER','CANCEL','LINK_RECEIPT','FULFILL') THEN q.amount ELSE NULL END);
 INSERT INTO gasbola_private.commerce_receipts(club_id,actor_id,request_id,command,result) VALUES(p_club,m.user_id,p_request,command,result)
 ON CONFLICT(club_id,actor_id,request_id) DO UPDATE SET result=EXCLUDED.result WHERE commerce_receipts.result->>'state'='PENDING';
 RETURN result;
END $$;
CREATE FUNCTION public.get_club_commerce(p_club uuid,p_offer_offset integer,p_order_offset integer) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.commerce_read(p_club,p_offer_offset,p_order_offset)$$;
CREATE FUNCTION public.manage_club_commerce(p_club uuid,p_request uuid,p_action text,p_target uuid,p_expected bigint,p_payload jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.commerce_command(p_club,p_request,p_action,p_target,p_expected,p_payload)$$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_actor(uuid,boolean),gasbola_private.commerce_read(uuid,integer,integer),gasbola_private.commerce_command(uuid,uuid,text,uuid,bigint,jsonb),public.get_club_commerce(uuid,integer,integer),public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.commerce_read(uuid,integer,integer),gasbola_private.commerce_command(uuid,uuid,text,uuid,bigint,jsonb),public.get_club_commerce(uuid,integer,integer),public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb) TO authenticated;
-- Inquiry and abandonment share the command serialization fence. An abandonment
-- tombstone prevents delayed RPC execution for the exact same actor/club/request.
CREATE FUNCTION gasbola_private.commerce_recovery(p_club uuid,p_request uuid,p_abandon boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $commerce_recovery$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,true); saved jsonb; state text;
BEGIN
 IF p_request IS NULL OR p_abandon IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('commerce:'||p_club::text,0));
 SELECT r.result INTO saved FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.actor_id=m.user_id AND r.request_id=p_request;
 IF FOUND THEN
  state:=CASE WHEN saved->>'state'='ABANDONED' THEN 'ABANDONED' WHEN saved->>'state'='PENDING' THEN 'PENDING' ELSE 'COMMITTED' END;
  IF state='PENDING' AND p_abandon THEN
   UPDATE gasbola_private.commerce_receipts SET result=jsonb_build_object('state','ABANDONED') WHERE club_id=p_club AND actor_id=m.user_id AND request_id=p_request;
   state:='ABANDONED';
  END IF;
 ELSIF p_abandon THEN
  state:='ABANDONED';
  INSERT INTO gasbola_private.commerce_receipts(club_id,actor_id,request_id,command,result)
  VALUES(p_club,m.user_id,p_request,'{}',jsonb_build_object('state','ABANDONED'));
 ELSE state:='ABSENT'; END IF;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_RECOVERY_V1','clubId',p_club,'requestId',p_request,'paymentEnabled',false,
  'state',state,'receipt',CASE WHEN state='COMMITTED' THEN saved ELSE NULL END);
END $commerce_recovery$;
-- Durable intent reservation on the existing receipt journal, not a second transaction store.
CREATE UNIQUE INDEX commerce_one_pending_actor_idx ON gasbola_private.commerce_receipts(club_id,actor_id) WHERE result->>'state'='PENDING';
CREATE FUNCTION gasbola_private.commerce_reserve(p_club uuid,p_request uuid,p_action text,p_target uuid,p_expected bigint,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $commerce_reserve$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,true); intent jsonb; prior gasbola_private.commerce_receipts%ROWTYPE;
BEGIN
 IF p_request IS NULL OR p_action IS NULL OR p_action NOT IN ('CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL','LINK_RECEIPT','FULFILL') OR p_expected IS NULL OR p_expected<0 OR p_expected>=9223372036854775807 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>4096 OR (p_action='CREATE' AND (p_target IS NOT NULL OR p_expected<>0)) OR (p_action<>'CREATE' AND (p_target IS NULL OR p_expected<1)) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action IN ('CREATE','EDIT','PUBLISH','ARCHIVE') AND m.role<>'OWNER' OR p_action IN ('LINK_RECEIPT','FULFILL') AND m.role NOT IN ('OWNER','TREASURER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('commerce:'||p_club::text,0));
 intent:=jsonb_build_object('action',p_action,'target',p_target,'expected',p_expected,'payload',p_payload);
 SELECT * INTO prior FROM gasbola_private.commerce_receipts WHERE club_id=p_club AND actor_id=m.user_id AND request_id=p_request;
 IF FOUND THEN
  IF prior.result->>'state'='ABANDONED' THEN RAISE EXCEPTION 'REQUEST_ABANDONED' USING ERRCODE='22023'; END IF;
  IF prior.command IS DISTINCT FROM intent THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM gasbola_private.commerce_receipts WHERE club_id=p_club AND actor_id=m.user_id AND result->>'state'='PENDING') THEN RAISE EXCEPTION 'COMMERCE_RECOVERY_REQUIRED' USING ERRCODE='55000'; END IF;
  INSERT INTO gasbola_private.commerce_receipts(club_id,actor_id,request_id,command,result) VALUES(p_club,m.user_id,p_request,intent,jsonb_build_object('state','PENDING')) RETURNING * INTO prior;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_RESERVATION_V1','clubId',p_club,'requestId',p_request,'state',CASE WHEN prior.result->>'state'='PENDING' THEN 'PENDING' ELSE 'COMMITTED' END,'paymentEnabled',false);
END $commerce_reserve$;
CREATE FUNCTION gasbola_private.commerce_pending(p_club uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $commerce_pending$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,false); prior gasbola_private.commerce_receipts%ROWTYPE;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('commerce:'||p_club::text,0));
 SELECT * INTO prior FROM gasbola_private.commerce_receipts WHERE club_id=p_club AND actor_id=m.user_id AND result->>'state'='PENDING';
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_PENDING_V1','clubId',p_club,'paymentEnabled',false,'pending',CASE WHEN FOUND THEN jsonb_build_object('op','COMMAND','clubId',p_club,'requestId',prior.request_id)||prior.command ELSE NULL END);
END $commerce_pending$;
-- Explicit administrative resolution of ineligible reservations only.
-- No order, payment, membership, or cash changes; keep original intent and audit.
CREATE FUNCTION gasbola_private.commerce_abandon_ineligible(p_club uuid,p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $abandon_ineligible$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); cleared bigint; enabled boolean;
BEGIN
 IF p_club IS NULL OR p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 IF NOT pg_try_advisory_xact_lock_shared(20261210,1801) THEN RAISE EXCEPTION 'CLUB_LIFECYCLE_BUSY' USING ERRCODE='55P03'; END IF;
 -- Club UPDATE excludes all commerce actors and membership insertions (FK).
 PERFORM 1 FROM public.clubs WHERE id=p_club AND workspace_kind='REGULAR' AND status='APPROVED' FOR UPDATE NOWAIT;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.club_memberships WHERE club_id=p_club ORDER BY id FOR SHARE NOWAIT;
 PERFORM pg_advisory_xact_lock(hashtextextended('commerce:'||p_club::text,0));
 SELECT a.enabled INTO enabled FROM gasbola_private.commerce_club_access a WHERE a.club_id=p_club FOR SHARE;
 UPDATE gasbola_private.commerce_receipts r SET result=jsonb_build_object('state','ABANDONED','resolution','ACCESS_INELIGIBLE','resolvedBy',actor,'resolvedAt',clock_timestamp(),'reason',btrim(p_reason))
 WHERE r.club_id=p_club AND r.result->>'state'='PENDING' AND
 (NOT coalesce(enabled,false) OR NOT EXISTS(
  SELECT 1 FROM public.club_memberships m WHERE m.club_id=p_club AND m.user_id=r.actor_id AND m.status='APPROVED'
  AND CASE
   WHEN r.command->>'action' IN ('CREATE','EDIT','PUBLISH','ARCHIVE') THEN m.role='OWNER'
   WHEN r.command->>'action' IN ('LINK_RECEIPT','FULFILL') THEN m.role IN ('OWNER','TREASURER')
   WHEN r.command->>'action'='ORDER' THEN true
   WHEN r.command->>'action'='CANCEL' THEN m.role IN ('OWNER','TREASURER') OR EXISTS(SELECT 1 FROM gasbola_private.commerce_orders q WHERE q.club_id=p_club AND q.id::text=r.command->>'target' AND q.buyer_membership_id=m.id)
   ELSE false END
 ));
 GET DIAGNOSTICS cleared=ROW_COUNT;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_ADMIN_RECOVERY_V1','userId',actor,'clubId',p_club,'cleared',cleared,'paymentEnabled',false);
END $abandon_ineligible$;
CREATE FUNCTION public.abandon_ineligible_club_commerce(p_club uuid,p_reason text) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $abandon_wrapper$ SELECT gasbola_private.commerce_abandon_ineligible(p_club,p_reason) $abandon_wrapper$;
REVOKE ALL ON FUNCTION public.abandon_ineligible_club_commerce(uuid,text),gasbola_private.commerce_abandon_ineligible(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.abandon_ineligible_club_commerce(uuid,text),gasbola_private.commerce_abandon_ineligible(uuid,text) TO authenticated;

-- Read the actor's own terminal receipts even if the browser lost its request ID.
-- Do not expose original payload, administrative reason or another actor's data.
CREATE FUNCTION gasbola_private.commerce_receipt_history(p_club uuid,p_offset integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $receipt_history$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,false); rows jsonb;
BEGIN
 IF p_offset IS NULL OR p_offset<0 OR p_offset>1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock_shared(hashtextextended('commerce:'||p_club::text,0));
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.requested_at DESC,x.request_id),'[]') INTO rows
 FROM (SELECT r.request_id,r.created_at AS requested_at,r.command->>'action' AS action,
  CASE WHEN r.result->>'state'='ABANDONED' THEN 'ABANDONED' ELSE 'COMMITTED' END AS state,
  CASE WHEN r.result->>'state'='ABANDONED' THEN NULL ELSE r.result->>'id' END AS target_id,
  CASE WHEN r.result->>'state'='ABANDONED' THEN NULL ELSE r.result->>'status' END AS result_status,
  CASE WHEN r.result->>'state'='ABANDONED' THEN NULL ELSE r.result->'amount' END AS amount
 FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.actor_id=m.user_id
  AND r.result->>'state' IS DISTINCT FROM 'PENDING'
 ORDER BY r.created_at DESC,r.request_id LIMIT 51 OFFSET p_offset) x;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_RECEIPT_HISTORY_V1','clubId',p_club,'offset',p_offset,'paymentEnabled',false,'rows',rows-50,'more',jsonb_array_length(rows)>50);
END $receipt_history$;
CREATE FUNCTION public.get_club_commerce_receipts(p_club uuid,p_offset integer) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $receipt_history_wrapper$ SELECT gasbola_private.commerce_receipt_history(p_club,p_offset) $receipt_history_wrapper$;
REVOKE ALL ON FUNCTION public.get_club_commerce_receipts(uuid,integer),gasbola_private.commerce_receipt_history(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_club_commerce_receipts(uuid,integer),gasbola_private.commerce_receipt_history(uuid,integer) TO authenticated;

CREATE FUNCTION public.reserve_club_commerce(p_club uuid,p_request uuid,p_action text,p_target uuid,p_expected bigint,p_payload jsonb) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $reserve_wrapper$ SELECT gasbola_private.commerce_reserve(p_club,p_request,p_action,p_target,p_expected,p_payload) $reserve_wrapper$;
CREATE FUNCTION public.get_pending_club_commerce(p_club uuid) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $pending_wrapper$ SELECT gasbola_private.commerce_pending(p_club) $pending_wrapper$;
REVOKE ALL ON FUNCTION public.reserve_club_commerce(uuid,uuid,text,uuid,bigint,jsonb),gasbola_private.commerce_reserve(uuid,uuid,text,uuid,bigint,jsonb),public.get_pending_club_commerce(uuid),gasbola_private.commerce_pending(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_club_commerce(uuid,uuid,text,uuid,bigint,jsonb),gasbola_private.commerce_reserve(uuid,uuid,text,uuid,bigint,jsonb),public.get_pending_club_commerce(uuid),gasbola_private.commerce_pending(uuid) TO authenticated;

CREATE FUNCTION public.recover_club_commerce(p_club uuid,p_request uuid,p_abandon boolean) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $commerce_wrapper$SELECT gasbola_private.commerce_recovery(p_club,p_request,p_abandon)$commerce_wrapper$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_recovery(uuid,uuid,boolean),public.recover_club_commerce(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.commerce_recovery(uuid,uuid,boolean),public.recover_club_commerce(uuid,uuid,boolean) TO authenticated;
COMMIT;
