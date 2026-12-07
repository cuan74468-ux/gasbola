-- Candidate: account service access, no checkout or enforcement.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.service_access_events(
 event_no bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 target_id uuid NOT NULL REFERENCES auth.users(id),
 request_id uuid NOT NULL,
 action text NOT NULL CHECK(action IN ('GRANT','REVOKE')),
 valid_until timestamptz,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 3 AND 180),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(actor_id,request_id),
 CHECK((action='GRANT' AND valid_until IS NOT NULL AND valid_until>created_at) OR (action='REVOKE' AND valid_until IS NULL))
);
CREATE INDEX service_access_target_latest ON gasbola_private.service_access_events(target_id,event_no DESC);
ALTER TABLE gasbola_private.service_access_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.service_access_events FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.service_access_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'SERVICE_ACCESS_APPEND_ONLY' USING ERRCODE='55000';END $$;
CREATE TRIGGER service_access_immutable BEFORE UPDATE OR DELETE ON gasbola_private.service_access_events FOR EACH ROW EXECUTE FUNCTION gasbola_private.service_access_immutable();
REVOKE ALL ON FUNCTION gasbola_private.service_access_immutable() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.service_access_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.workspace_read_actor(); e gasbola_private.service_access_events%ROWTYPE; s text;
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN
  RETURN jsonb_build_object('contract','GASBOLA_SERVICE_ACCESS_V1','userId',actor,'status','DEMO','validUntil',NULL,'enforcementEnabled',false,'paymentVerified',false);
 END IF;
 SELECT * INTO e FROM gasbola_private.service_access_events WHERE target_id=actor ORDER BY event_no DESC LIMIT 1;
 s:=CASE WHEN NOT FOUND THEN 'PILOT' WHEN e.action='REVOKE' THEN 'REVOKED' WHEN e.valid_until>now() THEN 'ACTIVE' ELSE 'EXPIRED' END;
 RETURN jsonb_build_object('contract','GASBOLA_SERVICE_ACCESS_V1','userId',actor,'status',s,'validUntil',e.valid_until,'enforcementEnabled',false,'paymentVerified',false);
END $$;
CREATE FUNCTION gasbola_private.service_access_record(p_target uuid,p_request uuid,p_action text,p_until timestamptz,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); e gasbola_private.service_access_events%ROWTYPE;
BEGIN
 IF p_target IS NULL OR p_request IS NULL OR p_action IS NULL OR p_action NOT IN ('GRANT','REVOKE') OR p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 180 OR (p_action='GRANT' AND p_until IS NULL) OR (p_action='REVOKE' AND p_until IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('service-access-request:'||actor::text||':'||p_request::text,0));
 SELECT * INTO e FROM gasbola_private.service_access_events WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF e.target_id IS DISTINCT FROM p_target OR e.action IS DISTINCT FROM p_action OR e.valid_until IS DISTINCT FROM p_until OR e.reason IS DISTINCT FROM btrim(p_reason) THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
 ELSE
  IF p_action='GRANT' AND (p_until<=clock_timestamp() OR p_until>clock_timestamp()+interval '366 days') THEN RAISE EXCEPTION 'INVALID_EXPIRY' USING ERRCODE='22023';END IF;
  PERFORM 1 FROM auth.users WHERE id=p_target AND is_anonymous IS NOT TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_TARGET' USING ERRCODE='22023';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('service-access-target:'||p_target::text,0));
  INSERT INTO gasbola_private.service_access_events(actor_id,target_id,request_id,action,valid_until,reason) VALUES(actor,p_target,p_request,p_action,p_until,btrim(p_reason)) RETURNING * INTO e;
 END IF;
 RETURN jsonb_build_object('contract','GASBOLA_SERVICE_ACCESS_RECEIPT_V1','requestId',e.request_id,'action',e.action,'validUntil',e.valid_until,'enforcementEnabled',false,'paymentVerified',false);
END $$;
CREATE FUNCTION public.get_service_access() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.service_access_read() $$;
CREATE FUNCTION public.record_service_access(p_target uuid,p_request uuid,p_action text,p_until timestamptz,p_reason text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT gasbola_private.service_access_record(p_target,p_request,p_action,p_until,p_reason) $$;
REVOKE ALL ON FUNCTION gasbola_private.service_access_read(),gasbola_private.service_access_record(uuid,uuid,text,timestamptz,text),public.get_service_access(),public.record_service_access(uuid,uuid,text,timestamptz,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.service_access_read(),gasbola_private.service_access_record(uuid,uuid,text,timestamptz,text),public.get_service_access(),public.record_service_access(uuid,uuid,text,timestamptz,text) TO authenticated;
COMMIT;
