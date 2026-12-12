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

CREATE FUNCTION gasbola_private.commerce_read(p_club uuid,p_offer_offset integer,p_order_offset integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,false); manager boolean:=m.role IN ('OWNER','TREASURER'); offers jsonb; orders jsonb;
BEGIN
 IF p_offer_offset IS NULL OR p_order_offset IS NULL OR p_offer_offset<0 OR p_order_offset<0 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY x.created_at DESC,x.id),'[]') INTO offers FROM (
  SELECT o.id,o.category,o.title,o.unit_price,o.capacity,o.status,o.revision,o.created_at,
   o.capacity-coalesce((SELECT sum(q.quantity) FROM gasbola_private.commerce_orders q WHERE q.club_id=o.club_id AND q.offer_id=o.id AND q.status<>'CANCELLED'),0) AS remaining
  FROM gasbola_private.commerce_offers o WHERE o.club_id=p_club AND (manager OR o.status='ACTIVE')
  ORDER BY o.created_at DESC,o.id OFFSET p_offer_offset LIMIT 51
 ) x;
 SELECT coalesce(jsonb_agg(x ORDER BY x.created_at DESC,x.id),'[]') INTO orders FROM (
  SELECT q.id,q.offer_id,q.buyer_membership_id,q.offer_title,q.category,q.unit_price,q.quantity,q.amount,q.status,q.revision,q.created_at,q.cancelled_at,
   CASE WHEN q.amount=0 THEN NULL WHEN q.status='CANCELLED' THEN 'CANCELLED' ELSE 'UNPAID' END AS invoice_status
  FROM gasbola_private.commerce_orders q WHERE q.club_id=p_club AND (manager OR q.buyer_membership_id=m.id)
  ORDER BY q.created_at DESC,q.id OFFSET p_order_offset LIMIT 51
 ) x;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_V1','clubId',p_club,'manage',manager,'paymentEnabled',false,
  'offers',offers-50,'orders',orders-50,'moreOffers',jsonb_array_length(offers)>50,'moreOrders',jsonb_array_length(orders)>50);
END $$;

CREATE FUNCTION gasbola_private.commerce_command(p_club uuid,p_request uuid,p_action text,p_target uuid,p_expected bigint,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,true); o gasbola_private.commerce_offers%ROWTYPE; q gasbola_private.commerce_orders%ROWTYPE;
 old_command jsonb; old_result jsonb; command jsonb; result jsonb; cat text; v_title text; price integer; cap integer; qty integer; reserved bigint; reason text;
BEGIN
 IF p_request IS NULL OR p_action IS NULL OR p_expected IS NULL OR p_expected<0 OR p_expected>=9223372036854775807 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>4096
 OR p_action NOT IN ('CREATE','EDIT','PUBLISH','ARCHIVE','ORDER','CANCEL') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action IN ('CREATE','EDIT','PUBLISH','ARCHIVE') AND m.role<>'OWNER' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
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
  RETURN old_result;
 END IF;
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
   INSERT INTO gasbola_private.commerce_orders(club_id,offer_id,buyer_membership_id,offer_title,category,offer_revision,unit_price,quantity,status)
   VALUES(p_club,o.id,m.id,o.title,o.category,o.revision,o.unit_price,qty,CASE WHEN o.unit_price=0 THEN 'NO_PAYMENT_REQUIRED' ELSE 'UNPAID' END) RETURNING * INTO q;
  END IF;
 ELSE
  SELECT * INTO q FROM gasbola_private.commerce_orders WHERE club_id=p_club AND id=p_target FOR UPDATE;
  IF NOT FOUND OR (m.role NOT IN ('OWNER','TREASURER') AND q.buyer_membership_id<>m.id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF q.revision<>p_expected THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001'; END IF;
  IF q.status='CANCELLED' OR (SELECT count(*) FROM jsonb_object_keys(p_payload))<>1 OR jsonb_typeof(p_payload->'reason') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023'; END IF;
  reason:=btrim(p_payload->>'reason');
  IF char_length(reason) NOT BETWEEN 3 AND 180 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  UPDATE gasbola_private.commerce_orders SET status='CANCELLED',cancelled_at=clock_timestamp(),cancelled_by=m.user_id,cancel_reason=reason,revision=revision+1 WHERE id=q.id RETURNING * INTO q;
 END IF;
 result:=jsonb_build_object('contract','GASBOLA_COMMERCE_V1','clubId',p_club,'requestId',p_request,'paymentEnabled',false,
  'id',CASE WHEN p_action IN ('ORDER','CANCEL') THEN q.id ELSE o.id END,
  'revision',CASE WHEN p_action IN ('ORDER','CANCEL') THEN q.revision ELSE o.revision END,
  'status',CASE WHEN p_action IN ('ORDER','CANCEL') THEN q.status ELSE o.status END,
  'amount',CASE WHEN p_action IN ('ORDER','CANCEL') THEN q.amount ELSE NULL END);
 INSERT INTO gasbola_private.commerce_receipts(club_id,actor_id,request_id,command,result) VALUES(p_club,m.user_id,p_request,command,result);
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
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $
DECLARE m public.club_memberships:=gasbola_private.commerce_actor(p_club,true); saved jsonb; state text;
BEGIN
 IF p_request IS NULL OR p_abandon IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'COMMERCE_ISOLATION_REQUIRED' USING ERRCODE='25000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('commerce:'||p_club::text,0));
 SELECT r.result INTO saved FROM gasbola_private.commerce_receipts r WHERE r.club_id=p_club AND r.actor_id=m.user_id AND r.request_id=p_request;
 IF FOUND THEN
  state:=CASE WHEN saved->>'state'='ABANDONED' THEN 'ABANDONED' ELSE 'COMMITTED' END;
 ELSIF p_abandon THEN
  state:='ABANDONED';
  INSERT INTO gasbola_private.commerce_receipts(club_id,actor_id,request_id,command,result)
  VALUES(p_club,m.user_id,p_request,'{}',jsonb_build_object('state','ABANDONED'));
 ELSE state:='ABSENT'; END IF;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCE_RECOVERY_V1','clubId',p_club,'requestId',p_request,'paymentEnabled',false,
  'state',state,'receipt',CASE WHEN state='COMMITTED' THEN saved ELSE NULL END);
END $;
CREATE FUNCTION public.recover_club_commerce(p_club uuid,p_request uuid,p_abandon boolean) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $SELECT gasbola_private.commerce_recovery(p_club,p_request,p_abandon)$;
REVOKE ALL ON FUNCTION gasbola_private.commerce_recovery(uuid,uuid,boolean),public.recover_club_commerce(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.commerce_recovery(uuid,uuid,boolean),public.recover_club_commerce(uuid,uuid,boolean) TO authenticated;
COMMIT;
