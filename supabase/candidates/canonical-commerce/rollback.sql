-- Safe removal only before any durable usage. For live data, disable access; never drop history.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.commerce_settlement_links,gasbola_private.commerce_club_access,gasbola_private.commerce_offers,gasbola_private.commerce_orders,gasbola_private.commerce_receipts IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.commerce_settlement_links) OR EXISTS(SELECT 1 FROM gasbola_private.commerce_club_access) OR EXISTS(SELECT 1 FROM gasbola_private.commerce_offers) OR EXISTS(SELECT 1 FROM gasbola_private.commerce_orders) OR EXISTS(SELECT 1 FROM gasbola_private.commerce_receipts) THEN
 RAISE EXCEPTION 'COMMERCE_HISTORY_PRESENT_DISABLE_ONLY'; END IF;
END $$;
DROP TRIGGER zz_commerce_lifecycle_guard ON public.clubs;
DROP FUNCTION gasbola_private.commerce_lifecycle_guard();
DROP FUNCTION gasbola_private.commerce_lifecycle_obligations(uuid);
DROP FUNCTION public.abandon_ineligible_club_commerce(uuid,text);
DROP FUNCTION gasbola_private.commerce_abandon_ineligible(uuid,text);
DROP FUNCTION public.get_club_commerce_receipts(uuid,integer);
DROP FUNCTION gasbola_private.commerce_receipt_history(uuid,integer);
DROP FUNCTION public.reserve_club_commerce(uuid,uuid,text,uuid,bigint,jsonb);
DROP FUNCTION public.get_pending_club_commerce(uuid);
DROP FUNCTION gasbola_private.commerce_reserve(uuid,uuid,text,uuid,bigint,jsonb);
DROP FUNCTION gasbola_private.commerce_pending(uuid);
DROP FUNCTION public.recover_club_commerce(uuid,uuid,boolean);
DROP FUNCTION gasbola_private.commerce_recovery(uuid,uuid,boolean);
DROP FUNCTION public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb);
DROP FUNCTION public.get_club_commerce(uuid,integer,integer);
DROP FUNCTION gasbola_private.commerce_command(uuid,uuid,text,uuid,bigint,jsonb);
DROP FUNCTION gasbola_private.commerce_read(uuid,integer,integer);
DROP FUNCTION public.get_club_business_finance(uuid,integer);
DROP FUNCTION gasbola_private.club_business_finance(uuid,integer);
DROP FUNCTION gasbola_private.commerce_finance_projection(uuid,integer);
DROP FUNCTION gasbola_private.commerce_actor(uuid,boolean);
DROP FUNCTION gasbola_private.commerce_settlement_state(uuid,uuid);
DROP TABLE gasbola_private.commerce_settlement_links,gasbola_private.commerce_receipts,gasbola_private.commerce_orders,gasbola_private.commerce_offers,gasbola_private.commerce_club_access;
DROP FUNCTION gasbola_private.commerce_row_fence();
COMMIT;
