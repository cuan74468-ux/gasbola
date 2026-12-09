BEGIN;
INSERT INTO auth.users(id,aud,role,email,is_anonymous) VALUES ('19700000-0000-4000-8000-000000000001','authenticated','authenticated','draft-owner@example.invalid',false),('19700000-0000-4000-8000-000000000002','authenticated','authenticated','draft-member@example.invalid',false),('19700000-0000-4000-8000-000000000003','authenticated','authenticated','draft-outsider@example.invalid',false);
INSERT INTO auth.sessions(id,user_id,not_after) VALUES ('29700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000002','19700000-0000-4000-8000-000000000002',now()+interval '1 hour'),('29700000-0000-4000-8000-000000000003','19700000-0000-4000-8000-000000000003',now()+interval '1 hour');
INSERT INTO public.clubs(id,name,sport,status,workspace_kind) VALUES ('39700000-0000-4000-8000-000000000001','Draft test','FUTSAL','APPROVED','REGULAR');
INSERT INTO public.club_memberships(id,club_id,user_id,role,status) VALUES ('49700000-0000-4000-8000-000000000001','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000001','OWNER','APPROVED'),('49700000-0000-4000-8000-000000000002','39700000-0000-4000-8000-000000000001','19700000-0000-4000-8000-000000000002','MEMBER','APPROVED');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000001',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000001","session_id":"29700000-0000-4000-8000-000000000001","is_anonymous":false}',true);
DO $$ DECLARE club uuid:='39700000-0000-4000-8000-000000000001'; draft jsonb; d jsonb; p jsonb; cat text; n integer:=0;
BEGIN
 d:=public.get_club_commercial_details(club);
 IF d->>'revision'<>'0' OR d->>'draftOnly'<>'true' OR d->'records'<>'{}'::jsonb THEN RAISE EXCEPTION 'EMPTY_DETAILS';END IF;
 SELECT jsonb_build_object('payment','UNDECIDED','offers',jsonb_agg(jsonb_build_object('category',x,'title',x||' test','price',25000))) INTO draft FROM unnest(ARRAY['MEMBERSHIP','MERCHANDISE','ACADEMY','VENUE','SPONSOR']) x;
 PERFORM public.save_club_business_draft(club,0,draft);
 FOREACH cat IN ARRAY ARRAY['MEMBERSHIP','MERCHANDISE','ACADEMY','VENUE','SPONSOR'] LOOP
  p:=CASE cat
  WHEN 'MEMBERSHIP' THEN '{"benefits":"Latihan","period":"Januari","eligibility":"Pengajuan","registration":"Hubungi pengurus"}'::jsonb
  WHEN 'MERCHANDISE' THEN '{"specs":"Jersey katun","stockRecorded":0,"orderMethod":"Tanya pengurus"}'::jsonb
  WHEN 'ACADEMY' THEN '{"audience":"Pemula","objective":"Latihan","schedule":"Rencana Sabtu","coach":"Pelatih klub","registration":"Hubungi pengurus"}'::jsonb
  WHEN 'VENUE' THEN '{"venue":"Lapangan","facilities":"Rumput","plannedSlots":"Rencana Sabtu","bookingMethod":"Konfirmasi pengurus"}'::jsonb
  ELSE '{"period":"Januari","agreedDeliverables":"Logo","evidenceReferences":"Catatan internal","gaps":"Belum diperiksa"}'::jsonb END;
  d:=public.save_club_commercial_details(club,1,n,cat,p);n:=n+1;
  IF (d->>'revision')::int<>n OR d->'records'->cat->'details' IS DISTINCT FROM p OR d->'records'->cat->>'provenance'<>'OWNER_RECORDED_DRAFT' OR d->>'paymentEnabled'<>'false' THEN RAISE EXCEPTION 'DETAIL_SAVE';END IF;
 END LOOP;
 IF public.get_club_commercial_details(club) IS DISTINCT FROM d THEN RAISE EXCEPTION 'DETAIL_READBACK';END IF;
 IF public.get_club_business_draft(club)->'draft' IS DISTINCT FROM draft THEN RAISE EXCEPTION 'BASE_CHANGED';END IF;
 BEGIN PERFORM public.save_club_commercial_details(club,1,0,'SPONSOR',p);RAISE EXCEPTION 'STALE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.save_club_commercial_details(club,1,5,'MERCHANDISE','{"specs":"Jersey","stockRecorded":-1,"orderMethod":"Tanya"}');RAISE EXCEPTION 'NEGATIVE_STOCK';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_club_commercial_details(club,1,5,'SPONSOR',p||'{"verified":true}'::jsonb);RAISE EXCEPTION 'FORGED_VERIFICATION';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 BEGIN PERFORM public.save_club_commercial_details(club,1,5,'VENUE','{"venue":"Pitch","facilities":"Lampu","plannedSlots":"Rencana","bookingMethod":"Tanya","confirmed":true}');RAISE EXCEPTION 'FORGED_BOOKING';EXCEPTION WHEN invalid_parameter_value THEN NULL;END;
 PERFORM public.save_club_business_draft(club,1,draft);
 d:=public.get_club_commercial_details(club);
 IF d->>'baseRevision'<>'2' OR d->'records'->'SPONSOR'->>'baseRevision'<>'1' OR d->>'revision'<>'5' THEN RAISE EXCEPTION 'STALE_PROVENANCE';END IF;
 BEGIN PERFORM public.save_club_commercial_details(club,1,5,'SPONSOR',p);RAISE EXCEPTION 'OLD_BASE_ACCEPTED';EXCEPTION WHEN serialization_failure THEN NULL;END;
 BEGIN PERFORM public.get_club_commercial_details('39700000-0000-4000-8000-000000000009');RAISE EXCEPTION 'CROSS_SCOPE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM count(*) FROM gasbola_private.club_business_drafts;RAISE EXCEPTION 'DIRECT_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
SELECT set_config('request.jwt.claim.sub','19700000-0000-4000-8000-000000000002',true);
SELECT set_config('request.jwt.claims','{"sub":"19700000-0000-4000-8000-000000000002","session_id":"29700000-0000-4000-8000-000000000002","is_anonymous":false}',true);
DO $$ BEGIN
 BEGIN PERFORM public.get_club_commercial_details('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'MEMBER_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.save_club_commercial_details('39700000-0000-4000-8000-000000000001',2,5,'MERCHANDISE','{"specs":"Jersey","stockRecorded":0,"orderMethod":"Tanya"}');RAISE EXCEPTION 'MEMBER_WRITE';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.get_club_commercial_details('39700000-0000-4000-8000-000000000001');RAISE EXCEPTION 'ANON_READ';EXCEPTION WHEN insufficient_privilege THEN NULL;END;END $$;
RESET ROLE;
ROLLBACK;
