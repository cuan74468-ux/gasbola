-- Isolated synthetic journal lifecycle; no production fixtures.
BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES
('19300000-0000-4000-8000-000000000001','authenticated','authenticated','guest-owner@example.invalid',false),
('19300000-0000-4000-8000-000000000002','authenticated','authenticated','guest-player@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
('29300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000001',now()+interval '1 hour'),
('29300000-0000-4000-8000-000000000002','19300000-0000-4000-8000-000000000002',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode,public_showcase) VALUES
('39300000-0000-4000-8000-000000000001','Guest host','FUTSAL','APPROVED','REGULAR','CLOSED',true),
('39300000-0000-4000-8000-000000000002','Private host','FUTSAL','APPROVED','REGULAR','CLOSED',false);
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES
('49300000-0000-4000-8000-000000000001','39300000-0000-4000-8000-000000000001','19300000-0000-4000-8000-000000000001','OWNER','APPROVED');
INSERT INTO public.profiles(user_id,display_name) VALUES('19300000-0000-4000-8000-000000000002','Guest player') ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name;
INSERT INTO public.club_agendas(id,club_id,kind,starts_at,venue,capacity,goalkeeper_capacity,waitlist_enabled,status) VALUES
('59300000-0000-4000-8000-000000000001','39300000-0000-4000-8000-000000000001','TRAINING',now()+interval '1 day','Test venue',4,1,true,'OPEN'),
('59300000-0000-4000-8000-000000000002','39300000-0000-4000-8000-000000000002','TRAINING',now()+interval '1 day','Private venue',4,1,true,'OPEN');
CREATE SCHEMA zz_guest_test;
REVOKE ALL ON SCHEMA zz_guest_test FROM PUBLIC;
GRANT USAGE ON SCHEMA zz_guest_test TO authenticated;
CREATE FUNCTION zz_guest_test.run(a jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE j jsonb;
BEGIN
 j:=public.matchday_recovery_reserve('manage_club_agenda_guest',a);
 IF j->>'requestId' IS DISTINCT FROM a->>'p_request' OR j->>'status' NOT IN ('PENDING','COMMITTED') THEN RAISE EXCEPTION 'GUEST_RESERVE_FAILED';END IF;
 j:=public.matchday_recovery_execute('manage_club_agenda_guest',a);
 IF j->>'status' IS DISTINCT FROM 'COMMITTED' THEN RAISE EXCEPTION 'GUEST_EXECUTION_FAILED';END IF;
 RETURN j;
END $body$;
REVOKE ALL ON FUNCTION zz_guest_test.run(jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION zz_guest_test.run(jsonb) TO authenticated;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000001","session_id":"29300000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE a jsonb:='{"p_club":"39300000-0000-4000-8000-000000000001","p_agenda":"59300000-0000-4000-8000-000000000001","p_request":"69300000-0000-4000-8000-000000000001","p_action":"CONFIGURE","p_expected_revision":0,"p_open":true,"p_cap":2,"p_caption":"Test","p_cost":"Gratis"}';BEGIN
 PERFORM zz_guest_test.run(a);
 PERFORM zz_guest_test.run(a);
 IF (SELECT revision FROM public.club_agendas WHERE id=(a->>'p_agenda')::uuid)<>1 THEN RAISE EXCEPTION 'CONFIGURE_REPLAY';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000002","session_id":"29300000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ DECLARE a jsonb:='{"p_club":"39300000-0000-4000-8000-000000000001","p_agenda":"59300000-0000-4000-8000-000000000001","p_request":"69300000-0000-4000-8000-000000000002","p_action":"APPLY","p_expected_revision":-1,"p_position":"FW"}';s jsonb;BEGIN
 s:=public.get_canonical_guest_state();
 IF jsonb_array_length(s->'guestOffers')<>1 OR s->'guestOffers'->0->>'remaining'<>'2' OR s->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'GUEST_OFFER_PROJECTION';END IF;
 PERFORM zz_guest_test.run(a);
 s:=public.get_canonical_guest_state();
 IF jsonb_array_length(s->'ownGuests')<>1 OR s->'ownGuests'->0->>'status'<>'PENDING' OR jsonb_array_length(s->'guestApplicationAgendas')<>1 THEN RAISE EXCEPTION 'GUEST_OWN_PROJECTION';END IF;
 BEGIN PERFORM public.matchday_recovery_reserve('manage_club_agenda_guest',a||'{"p_action":"APPROVE"}'::jsonb);RAISE EXCEPTION 'SELF_APPROVE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000001","session_id":"29300000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE g uuid;BEGIN
 SELECT id INTO g FROM public.agenda_guests WHERE agenda_id='59300000-0000-4000-8000-000000000001';
 IF g IS NULL THEN RAISE EXCEPTION 'GUEST_NOT_VISIBLE_TO_OWNER';END IF;
 PERFORM zz_guest_test.run(jsonb_build_object('p_club','39300000-0000-4000-8000-000000000001','p_agenda','59300000-0000-4000-8000-000000000001','p_request',gen_random_uuid(),'p_action','APPROVE','p_expected_revision',0,'p_guest',g));
 IF jsonb_array_length(public.get_canonical_guest_state()->'ownGuests')<>0 THEN RAISE EXCEPTION 'OTHER_APPLICATION_LEAK';END IF;
END $$;
SELECT set_config('request.jwt.claim.sub','19300000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19300000-0000-4000-8000-000000000002","session_id":"29300000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ DECLARE s jsonb:=public.get_canonical_guest_state();g uuid;BEGIN
 IF s->'guestOffers'->0->>'remaining'<>'1' OR s->'ownGuests'->0->>'status'<>'APPROVED' THEN RAISE EXCEPTION 'APPROVAL_PROJECTION';END IF;
 g:=(s->'ownGuests'->0->>'id')::uuid;
 PERFORM zz_guest_test.run(jsonb_build_object('p_club','39300000-0000-4000-8000-000000000001','p_agenda','59300000-0000-4000-8000-000000000001','p_request',gen_random_uuid(),'p_action','WITHDRAW','p_expected_revision',1,'p_guest',g));
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM gasbola_private.matchday_recovery_journal WHERE rpc_name='manage_club_agenda_guest' AND status='COMMITTED')<>4 THEN RAISE EXCEPTION 'GUEST_JOURNAL_COUNT';END IF;
 IF has_function_privilege('authenticated','public.manage_club_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text)','EXECUTE') OR has_function_privilege('authenticated','gasbola_private.manage_agenda_guest(uuid,uuid,uuid,text,bigint,uuid,text,boolean,integer,text,text)','EXECUTE') OR has_function_privilege('anon','public.get_canonical_guest_state()','EXECUTE') THEN RAISE EXCEPTION 'GUEST_ACL';END IF;
END $$;
SELECT 'CANONICAL_OPEN_MABAR_JOURNAL_PASS' result;
ROLLBACK;
