-- Candidate only. Extend the existing business draft row; no second catalogue, orders, billing or stock reservations.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE gasbola_private.club_business_drafts
 ADD COLUMN commercial_details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(commercial_details)='object' AND octet_length(commercial_details::text)<=32768),
 ADD COLUMN commercial_revision integer NOT NULL DEFAULT 0 CHECK(commercial_revision>=0);
CREATE FUNCTION gasbola_private.validate_commercial_details(p_category text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE allowed text[]; k text; v jsonb;
BEGIN
 IF p_data IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>5500 THEN RAISE EXCEPTION 'INVALID_DETAILS' USING ERRCODE='22023';END IF;
 allowed:=CASE p_category
 WHEN 'MEMBERSHIP' THEN ARRAY['benefits','period','eligibility','registration']
 WHEN 'MERCHANDISE' THEN ARRAY['specs','stockRecorded','orderMethod']
 WHEN 'ACADEMY' THEN ARRAY['audience','objective','schedule','coach','registration']
 WHEN 'VENUE' THEN ARRAY['venue','facilities','plannedSlots','bookingMethod']
 WHEN 'SPONSOR' THEN ARRAY['period','agreedDeliverables','evidenceReferences','gaps']
 ELSE NULL END;
 IF allowed IS NULL OR (SELECT count(*) FROM jsonb_object_keys(p_data))<>cardinality(allowed) THEN RAISE EXCEPTION 'INVALID_DETAILS' USING ERRCODE='22023';END IF;
 FOREACH k IN ARRAY allowed LOOP
  v:=p_data->k;
  IF k='stockRecorded' THEN
   IF jsonb_typeof(v) IS DISTINCT FROM 'number' OR (v#>>'{}') !~ '^(0|[1-9][0-9]{0,5})$' THEN RAISE EXCEPTION 'INVALID_STOCK_RECORD' USING ERRCODE='22023';END IF;
  ELSE
   IF jsonb_typeof(v) IS DISTINCT FROM 'string' OR char_length(btrim(v#>>'{}')) NOT BETWEEN 1 AND 800 OR char_length(v#>>'{}')>800 OR (v#>>'{}') ~ '[[:cntrl:]]' THEN RAISE EXCEPTION 'INVALID_DETAILS' USING ERRCODE='22023';END IF;
   IF k='period' AND char_length(v#>>'{}')>160 THEN RAISE EXCEPTION 'INVALID_DETAILS' USING ERRCODE='22023';END IF;
  END IF;
 END LOOP;
 RETURN p_data;
END $$;
CREATE FUNCTION gasbola_private.commercial_details_read(p_club uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.business_draft_actor(p_club,false); r gasbola_private.club_business_drafts%ROWTYPE;
BEGIN
 SELECT * INTO r FROM gasbola_private.club_business_drafts WHERE club_id=p_club;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCIAL_DETAILS_V1','clubId',p_club,'baseRevision',coalesce(r.revision,0),'revision',coalesce(r.commercial_revision,0),'records',coalesce(r.commercial_details,'{}'::jsonb),'draftOnly',true,'paymentEnabled',false);
END $$;
CREATE FUNCTION gasbola_private.commercial_details_write(p_club uuid,p_base_revision integer,p_revision integer,p_category text,p_details jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.business_draft_actor(p_club,true); r gasbola_private.club_business_drafts%ROWTYPE; d jsonb:=gasbola_private.validate_commercial_details(p_category,p_details); offer jsonb;
BEGIN
 IF p_base_revision IS NULL OR p_base_revision<1 OR p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 THEN RAISE EXCEPTION 'INVALID_REVISION' USING ERRCODE='22023';END IF;
 -- Same lock as the existing business draft writer, so changes cannot cross a base revision.
 PERFORM pg_advisory_xact_lock(hashtextextended('business-draft:'||p_club::text,0));
 SELECT * INTO r FROM gasbola_private.club_business_drafts WHERE club_id=p_club FOR UPDATE;
 IF r.revision IS NULL OR r.revision<>p_base_revision OR r.commercial_revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 SELECT x INTO offer FROM jsonb_array_elements(r.draft->'offers') x WHERE x->>'category'=p_category;
 IF offer IS NULL THEN RAISE EXCEPTION 'OFFER_REQUIRED' USING ERRCODE='22023';END IF;
 UPDATE gasbola_private.club_business_drafts SET commercial_details=jsonb_set(commercial_details,ARRAY[p_category],jsonb_build_object('baseRevision',r.revision,'offerTitle',offer->>'title','offerPrice',offer->'price','details',d,'provenance','OWNER_RECORDED_DRAFT','recordedAt',clock_timestamp()),true),commercial_revision=commercial_revision+1 WHERE club_id=p_club RETURNING * INTO r;
 RETURN jsonb_build_object('contract','GASBOLA_COMMERCIAL_DETAILS_V1','clubId',p_club,'baseRevision',r.revision,'revision',r.commercial_revision,'records',r.commercial_details,'draftOnly',true,'paymentEnabled',false);
END $$;
CREATE FUNCTION public.get_club_commercial_details(p_club uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.commercial_details_read(p_club)$$;
CREATE FUNCTION public.save_club_commercial_details(p_club uuid,p_base_revision integer,p_revision integer,p_category text,p_details jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$SELECT gasbola_private.commercial_details_write(p_club,p_base_revision,p_revision,p_category,p_details)$$;
REVOKE ALL ON FUNCTION gasbola_private.validate_commercial_details(text,jsonb),gasbola_private.commercial_details_read(uuid),gasbola_private.commercial_details_write(uuid,integer,integer,text,jsonb),public.get_club_commercial_details(uuid),public.save_club_commercial_details(uuid,integer,integer,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.commercial_details_read(uuid),gasbola_private.commercial_details_write(uuid,integer,integer,text,jsonb),public.get_club_commercial_details(uuid),public.save_club_commercial_details(uuid,integer,integer,text,jsonb) TO authenticated;
COMMIT;
