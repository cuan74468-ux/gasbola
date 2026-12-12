-- Existing isolated recovery CI DB only. All fixture data rolled back.
BEGIN;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.commerce_club_access) OR has_table_privilege('authenticated','gasbola_private.commerce_orders','SELECT,INSERT,UPDATE,DELETE') OR has_function_privilege('anon','public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb)','EXECUTE') OR has_function_privilege('service_role','public.manage_club_commerce(uuid,uuid,text,uuid,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'COMMERCE_DEFAULT_OFF_OR_ACL'; END IF;
END $$;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
 ('19100000-0000-4000-8000-000000000001','authenticated','authenticated','commerce-owner@example.invalid',false),
 ('19100000-0000-4000-8000-000000000002','authenticated','authenticated','commerce-member@example.invalid',false),
 ('19100000-0000-4000-8000-000000000003','authenticated','authenticated','commerce-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('29100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000002','19100000-0000-4000-8000-000000000002',now()+interval '1 hour'),
 ('29100000-0000-4000-8000-000000000003','19100000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES
 ('39100000-0000-4000-8000-000000000001','Commerce fixture','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
 ('49100000-0000-4000-8000-000000000001','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000001','OWNER','APPROVED'),
 ('49100000-0000-4000-8000-000000000002','39100000-0000-4000-8000-000000000001','19100000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000001","session_id":"29100000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_commerce('39100000-0000-4000-8000-000000000001',0,0); RAISE EXCEPTION 'DEFAULT_OFF_FAILED'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'COMMERCE_DISABLED' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
INSERT INTO gasbola_private.commerce_club_access(club_id,enabled) VALUES('39100000-0000-4000-8000-000000000001',true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; r jsonb; replay jsonb; offer uuid; payload jsonb:='{"category":"MERCHANDISE","title":"Jersey","unitPrice":25000,"capacity":2}'; req uuid:=gen_random_uuid();
BEGIN
 r:=public.manage_club_commerce(c,req,'CREATE',NULL,0,payload);
 replay:=public.manage_club_commerce(c,req,'CREATE',NULL,0,payload);
 IF r IS DISTINCT FROM replay OR r->>'status'<>'DRAFT' THEN RAISE EXCEPTION 'CREATE_REPLAY'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,req,'CREATE',NULL,0,payload||'{"capacity":3}'); RAISE EXCEPTION 'CONFLICT_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_CONFLICT' THEN RAISE; END IF; END;
 offer:=(r->>'id')::uuid;
 PERFORM public.manage_club_commerce(c,gen_random_uuid(),'EDIT',offer,1,payload);
 r:=public.manage_club_commerce(c,gen_random_uuid(),'PUBLISH',offer,2,'{}');
 IF r->>'status'<>'ACTIVE' THEN RAISE EXCEPTION 'PUBLISH'; END IF;
 PERFORM set_config('commerce.test.offer',offer::text,true);
END $$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000002","session_id":"29100000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$
DECLARE c uuid:='39100000-0000-4000-8000-000000000001'; offer uuid:=current_setting('commerce.test.offer')::uuid; r jsonb; q uuid; req uuid:=gen_random_uuid(); payload jsonb:='{"quantity":2,"expectedUnitPrice":25000}';
BEGIN
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ARCHIVE',offer,3,'{}'); RAISE EXCEPTION 'MEMBER_ARCHIVE'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,2,payload); RAISE EXCEPTION 'STALE_ACCEPTED'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 IF public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'ABSENT' THEN RAISE EXCEPTION 'RECOVERY_ABSENT'; END IF;
 r:=public.manage_club_commerce(c,req,'ORDER',offer,3,payload);
 IF public.recover_club_commerce(c,req,true)->'receipt' IS DISTINCT FROM r OR public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'RECOVERY_COMMITTED'; END IF;
 IF r->>'status'<>'UNPAID' OR r->>'amount'<>'50000' OR r IS DISTINCT FROM public.manage_club_commerce(c,req,'ORDER',offer,3,payload) THEN RAISE EXCEPTION 'ORDER_SNAPSHOT'; END IF;
 q:=(r->>'id')::uuid;
 BEGIN PERFORM public.manage_club_commerce(c,gen_random_uuid(),'ORDER',offer,3,payload); RAISE EXCEPTION 'OVERBOOK'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'CAPACITY_UNAVAILABLE' THEN RAISE; END IF; END;
 r:=public.get_club_commerce(c,0,0);
 IF r->'offers'->0->>'remaining'<>'0' OR r->'orders'->0->>'invoice_status'<>'UNPAID' OR r->>'manage'<>'false' THEN RAISE EXCEPTION 'PROJECTION'; END IF;
 r:=public.manage_club_commerce(c,gen_random_uuid(),'CANCEL',q,1,'{"reason":"Tidak jadi"}');
 IF r->>'status'<>'CANCELLED' THEN RAISE EXCEPTION 'CANCEL'; END IF;
 r:=public.get_club_commerce(c,0,0);
 IF r->'offers'->0->>'remaining'<>'2' OR r->'orders'->0->>'invoice_status'<>'CANCELLED' THEN RAISE EXCEPTION 'CAPACITY_RELEASE'; END IF;
 req:=gen_random_uuid();
 IF public.recover_club_commerce(c,req,true)->>'state' IS DISTINCT FROM 'ABANDONED' OR public.recover_club_commerce(c,req,false)->>'state' IS DISTINCT FROM 'ABANDONED' THEN RAISE EXCEPTION 'RECOVERY_TOMBSTONE'; END IF;
 BEGIN PERFORM public.manage_club_commerce(c,req,'ORDER',offer,3,payload); RAISE EXCEPTION 'DELAYED_REQUEST_ACCEPTED'; EXCEPTION WHEN invalid_parameter_value THEN IF SQLERRM<>'REQUEST_ABANDONED' THEN RAISE; END IF; END;
 PERFORM set_config('commerce.test.abandoned',req::text,true);
END $$;
SELECT set_config('request.jwt.claim.sub','19100000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19100000-0000-4000-8000-000000000003","session_id":"29100000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_commerce('39100000-0000-4000-8000-000000000001',0,0); RAISE EXCEPTION 'OUTSIDER_READ'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
 BEGIN PERFORM public.recover_club_commerce('39100000-0000-4000-8000-000000000001',current_setting('commerce.test.abandoned')::uuid,true); RAISE EXCEPTION 'OUTSIDER_RECOVERY'; EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'FORBIDDEN' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.club_cash_entries WHERE club_id='39100000-0000-4000-8000-000000000001') OR (SELECT count(*) FROM gasbola_private.commerce_orders WHERE club_id='39100000-0000-4000-8000-000000000001')<>1 THEN RAISE EXCEPTION 'LEDGER_MUTATION_OR_DUPLICATE'; END IF;
END $$;
ROLLBACK;
