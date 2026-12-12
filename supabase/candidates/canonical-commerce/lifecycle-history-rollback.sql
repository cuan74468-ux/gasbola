-- Restore exact original suspended history before removing Commerce.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $restore$
DECLARE fn regprocedure:='gasbola_private.suspended_club_history(uuid,text,integer,integer)'::regprocedure;
 src text; def text; acl aclitem[];
 anchor text:=' END IF;
 RETURN jsonb_build_object(''contract'',''GASBOLA_SUSPENDED_CLUB_HISTORY_V1''';
 addition text:=' ELSIF p_section=''commerce'' THEN
  SELECT count(*) INTO total FROM gasbola_private.commerce_orders o WHERE o.club_id=c.id AND (finance_all OR o.buyer_membership_id=m.id);
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC,q.id),''[]'') INTO rows FROM (
   SELECT o.id,o.offer_title,o.category,o.quantity,o.unit_price,o.amount,o.status,o.created_at,o.cancelled_at,o.fulfilled_at,
    gasbola_private.commerce_settlement_state(o.club_id,o.id) AS settlement_state
   FROM gasbola_private.commerce_orders o WHERE o.club_id=c.id AND (finance_all OR o.buyer_membership_id=m.id)
   ORDER BY o.created_at DESC,o.id LIMIT p_limit OFFSET p_offset
  ) q;
';
 sections text:='''overview'',''fixtures'',''external'',''dues'',''cash''';
 expanded text:='''overview'',''fixtures'',''external'',''dues'',''cash'',''commerce''';
BEGIN
 SELECT prosrc,pg_get_functiondef(oid),proacl INTO src,def,acl FROM pg_proc WHERE oid=fn;
 IF md5(replace(replace(src,expanded,sections),addition||anchor,anchor)) IS DISTINCT FROM 'b892f22b1237aa9a5b54baa773f257e2' THEN RAISE EXCEPTION 'COMMERCE_HISTORY_ROLLBACK_BASELINE_CHANGED'; END IF;
 EXECUTE replace(replace(def,expanded,sections),addition||anchor,anchor);
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid=fn) IS DISTINCT FROM 'b892f22b1237aa9a5b54baa773f257e2' OR (SELECT proacl FROM pg_proc WHERE oid=fn) IS DISTINCT FROM acl THEN RAISE EXCEPTION 'COMMERCE_HISTORY_ROLLBACK_MISMATCH'; END IF;
END $restore$;
COMMIT;
