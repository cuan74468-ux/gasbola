BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19700000-0000-4000-8000-000000000001','authenticated','authenticated','draft-owner@example.invalid',false),('19700000-0000-4000-8000-000000000002','authenticated','authenticated','draft-member@example.invalid',false),('19700000-0000-4000-8000-000000000003','authenticated','authenticated','draft-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39700000-0000-4000-8000-000000000001','Draft test','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE draft jsonb:='{"payment":"DANA","offers":[{"category":"MABAR","title":"Main bersama","price":25000}]}'::jsonb;r jsonb; BEGIN
 r:=public.get_club_business_draft('39700000-0000-4000-8000-000000000001');
 IF r->>'revision'<>'0' OR r->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'INITIAL';END IF;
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
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_club_business_draft('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'ANON_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
ROLLBACK;
