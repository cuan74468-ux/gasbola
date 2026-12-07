BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19700000-0000-4000-8000-000000000001','authenticated','authenticated','draft-owner@example.invalid',false),('19700000-0000-4000-8000-000000000002','authenticated','authenticated','draft-member@example.invalid',false),('19700000-0000-4000-8000-000000000003','authenticated','authenticated','draft-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39700000-0000-4000-8000-000000000001','Draft test','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MEMBER','APPROVED');
-- Synthetic legacy source: preserve the original draft, then prove canonical writes take precedence.
INSERT INTO gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) VALUES
 ('regular','account','business-draft-test-owner','19700000-0000-4000-8000-000000000001'),
 ('regular','club','business-draft-test-club','39700000-0000-4000-8000-000000000001');
DO $$ DECLARE raw text:='{"rev":197,"profiles":[],"clubs":[{"id":"business-draft-test-club","requestedBy":"business-draft-test-owner","businessDraft":{"payment":"TRANSFER","offers":[{"category":"SPONSOR","title":"Legacy sponsor","price":70000}]}}],"members":[],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}'; BEGIN
 INSERT INTO gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) VALUES('69700000-0000-4000-8000-000000000001','regular',197,encode(sha256(convert_to(raw,'UTF8')),'hex'),'PLANNED');
 PERFORM gasbola_private.preserve_legacy_source('69700000-0000-4000-8000-000000000001',raw);
 UPDATE gasbola_private.migration_batches SET status='RECONCILED' WHERE id='69700000-0000-4000-8000-000000000001';
END $$;
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29700000-0000-4000-8000-000000000004','19700000-0000-4000-8000-000000000001',now()+interval '1 hour');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE draft jsonb:='{"payment":"DANA","offers":[{"category":"MABAR","title":"Main bersama","price":25000}]}'::jsonb;r jsonb; BEGIN
 r:=public.get_club_business_draft('39700000-0000-4000-8000-000000000001');
 IF r->>'revision'<>'0' OR r->>'paymentEnabled'<>'false' OR r->'draft' IS DISTINCT FROM '{"payment":"TRANSFER","offers":[{"category":"SPONSOR","title":"Legacy sponsor","price":70000}]}'::jsonb THEN RAISE EXCEPTION 'LEGACY_SEED';END IF;
 r:=public.save_club_business_draft('39700000-0000-4000-8000-000000000001',0,draft);
 IF r->>'revision'<>'1' OR r->'draft'<>draft OR r->>'paymentEnabled'<>'false' OR public.get_club_business_draft('39700000-0000-4000-8000-000000000001')->'draft'<>draft THEN RAISE EXCEPTION 'PERSISTENCE';END IF;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',0,draft);RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',1,'{"payment":"DANA","offers":[{"category":"MABAR","title":"xx","price":-1}]}');RAISE EXCEPTION 'BAD_PRICE_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',1,jsonb_set(draft,'{offers}',(draft->'offers')||(draft->'offers')));RAISE EXCEPTION 'DUPLICATE_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 r:=public.save_club_business_draft('39700000-0000-4000-8000-000000000001',1,'{"payment":"UNDECIDED","offers":[]}');
 IF r->>'revision'<>'2' OR jsonb_array_length(r->'draft'->'offers')<>0 THEN RAISE EXCEPTION 'CLEAR';END IF;
 -- All eight categories share a single revision and survive a fresh server read.
 SELECT jsonb_build_object('payment','TRANSFER','offers',jsonb_agg(jsonb_build_object('category',cat,'title',cat||' test','price',25000) ORDER BY ord)) INTO draft
 FROM unnest(ARRAY['MEMBERSHIP','MABAR','SEASON','TOURNAMENT','SPONSOR','MERCHANDISE','ACADEMY','VENUE']) WITH ORDINALITY AS a(cat,ord);
 r:=public.save_club_business_draft('39700000-0000-4000-8000-000000000001',2,draft);
 IF r->>'revision'<>'3' OR r->'draft' IS DISTINCT FROM draft OR r->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'ALL_CATEGORIES_SAVE';END IF;
 r:=public.get_club_business_draft('39700000-0000-4000-8000-000000000001');
 IF r->>'revision'<>'3' OR r->'draft' IS DISTINCT FROM draft OR r->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'ALL_CATEGORIES_READ';END IF;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',3,jsonb_set(draft,'{offers,0,title}','"  "'::jsonb));RAISE EXCEPTION 'BLANK_TITLE_ACCEPTED';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 IF public.get_club_business_draft('39700000-0000-4000-8000-000000000001')->>'revision'<>'3' THEN RAISE EXCEPTION 'INVALID_WRITE_MUTATED_REVISION';END IF;
 BEGIN PERFORM count(*) FROM gasbola_private.club_business_drafts;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
-- A second independently authenticated session must see the committed logical state,
-- and cannot replace it with a stale revision. This is a sequential session test, not a race.
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000004","is_anonymous":false}',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.get_club_business_draft('39700000-0000-4000-8000-000000000001');
 IF r->>'revision'<>'3' OR jsonb_array_length(r->'draft'->'offers')<>8 THEN RAISE EXCEPTION 'SECOND_SESSION_READ';END IF;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',2,'{"payment":"UNDECIDED","offers":[]}');RAISE EXCEPTION 'SECOND_SESSION_STALE';EXCEPTION WHEN serialization_failure THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000002","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_business_draft('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'MEMBER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',3,'{"payment":"UNDECIDED","offers":[]}');RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000003","session_id":"29700000-0000-4000-8000-000000000003","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_business_draft('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'OUTSIDE_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',3,'{"payment":"UNDECIDED","offers":[]}');RAISE EXCEPTION 'OUTSIDE_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
-- Reuse the proven demo entitlement contract with the same regular Owner.
UPDATE auth.users SET email_confirmed_at=now() WHERE id='19700000-0000-4000-8000-000000000001';
INSERT INTO auth.identities(provider_id,user_id,identity_data,provider) VALUES
 ('business-draft-demo-subject','19700000-0000-4000-8000-000000000001','{"sub":"business-draft-demo-subject","email_verified":true}','google');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind,admission_mode) VALUES
 ('39700000-0000-4000-8000-000000000002','Synthetic draft demo','FUTSAL','APPROVED','DEMO','CLOSED');
INSERT INTO gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) VALUES
 ('demo','club','business-draft-demo-club','39700000-0000-4000-8000-000000000002');
DO $$ DECLARE raw text:='{"rev":197,"profiles":[],"clubs":[{"id":"business-draft-demo-club","requestedBy":"business-draft-test-owner","businessDraft":{"payment":"UNDECIDED","offers":[]}}],"members":[],"requests":[],"seasons":[],"days":[],"attendance":[],"comps":[],"cycles":[],"dues":[],"cash":[],"audit":[],"receipts":[],"sparring":[],"guests":[]}'; BEGIN
 INSERT INTO gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) VALUES('69700000-0000-4000-8000-000000000002','demo',197,encode(sha256(convert_to(raw,'UTF8')),'hex'),'PLANNED');
 PERFORM gasbola_private.preserve_legacy_source('69700000-0000-4000-8000-000000000002',raw);
 UPDATE gasbola_private.migration_batches SET status='RECONCILED' WHERE id='69700000-0000-4000-8000-000000000002';
END $$;
INSERT INTO gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,demo_eligible) VALUES
 ('business-draft-test-owner',sha256(convert_to('business-draft-demo-subject','UTF8')),'69700000-0000-4000-8000-000000000001',true);
INSERT INTO gasbola_private.demo_workspace_bindings(club_id,legacy_uid,source_batch_id) VALUES
 ('39700000-0000-4000-8000-000000000002','business-draft-test-owner','69700000-0000-4000-8000-000000000002');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000004","is_anonymous":false}',true);
DO $$ BEGIN
 IF public.get_migrated_demo_snapshot()->>'available' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'DUAL_CONTEXT_FIXTURE_INVALID';END IF;
 BEGIN PERFORM public.get_club_business_draft('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'DUAL_CONTEXT_READ';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'DEMO_READ_ONLY' THEN RAISE;END IF;END;
 BEGIN PERFORM public.save_club_business_draft('39700000-0000-4000-8000-000000000001',3,'{"payment":"UNDECIDED","offers":[]}');RAISE EXCEPTION 'DUAL_CONTEXT_WRITE';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'DEMO_READ_ONLY' THEN RAISE;END IF;END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT revision FROM gasbola_private.club_business_drafts WHERE club_id='39700000-0000-4000-8000-000000000001') IS DISTINCT FROM 3 THEN RAISE EXCEPTION 'DUAL_CONTEXT_MUTATION';END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_club_business_draft('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'ANON_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
ROLLBACK;
