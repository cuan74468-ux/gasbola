-- Candidate: persistent NON-SECRET integration policy drafts. No execution path, secret storage, checkout or provider call.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.integration_provider_policy(
 provider_id text PRIMARY KEY,
 capability text NOT NULL CHECK(capability IN ('TEXT','IMAGE','VIDEO','PAYMENT','NOTIFICATION','STORAGE','PUBLISHING')),
 label text NOT NULL,
 model_id text NOT NULL DEFAULT '' CHECK(model_id='' OR (model_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' AND model_id !~* '^(sk-|AIza|sb_|eyJ)')),
 daily_calls integer NOT NULL DEFAULT 0 CHECK(daily_calls BETWEEN 0 AND 100),
 daily_budget_idr integer NOT NULL DEFAULT 0 CHECK(daily_budget_idr BETWEEN 0 AND 1000000),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((daily_calls=0 AND daily_budget_idr=0) OR (daily_calls>0 AND daily_budget_idr>0)),
 CHECK(capability IN ('TEXT','IMAGE','VIDEO') OR model_id='')
);
INSERT INTO gasbola_private.integration_provider_policy(provider_id,capability,label) VALUES
('GEMINI_TEXT','TEXT','Google Gemini'),
('DEEPSEEK_TEXT','TEXT','DeepSeek'),
('CLAUDE_TEXT','TEXT','Anthropic Claude'),
('GEMINI_IMAGE','IMAGE','Google Gemini Image'),
('FLUX_IMAGE','IMAGE','Black Forest Labs FLUX'),
('SEEDREAM_IMAGE','IMAGE','BytePlus Seedream'),
('SEEDANCE_VIDEO','VIDEO','BytePlus Seedance'),
('VEO_VIDEO','VIDEO','Google Veo'),
('DANA_MERCHANT','PAYMENT','DANA Bisnis'),
('QRIS_PROVIDER','PAYMENT','QRIS provider'),
('WHATSAPP','NOTIFICATION','WhatsApp Business'),
('ASSET_STORAGE','STORAGE','Supabase Storage'),
('PUBLISHING','PUBLISHING','Publishing provider');
CREATE TABLE gasbola_private.integration_policy_audit(
 actor_id uuid NOT NULL REFERENCES auth.users(id), request_id uuid NOT NULL,
 provider_id text NOT NULL REFERENCES gasbola_private.integration_provider_policy(provider_id),
 expected_revision bigint NOT NULL, model_id text NOT NULL, daily_calls integer NOT NULL, daily_budget_idr integer NOT NULL,
 result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id), UNIQUE(provider_id,expected_revision)
);
ALTER TABLE gasbola_private.integration_provider_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.integration_policy_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.integration_provider_policy,gasbola_private.integration_policy_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.integration_admin_actor() RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.workspace_read_actor();
BEGIN
 PERFORM gasbola_private.assert_regular_write_actor();
 IF NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=actor AND a.active) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN actor;
END $body$;
REVOKE ALL ON FUNCTION gasbola_private.integration_admin_actor() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.integration_control_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor();p jsonb;
BEGIN
 SELECT jsonb_agg(jsonb_build_object('id',provider_id,'label',label,'capability',capability,'modelId',model_id,'dailyCalls',daily_calls,'dailyBudgetIdr',daily_budget_idr,'revision',revision,'updatedAt',updated_at,'credentialStatus','NOT_VERIFIED','executionEnabled',false) ORDER BY capability,provider_id) INTO p FROM gasbola_private.integration_provider_policy;
 RETURN jsonb_build_object('contract','GASBOLA_INTEGRATION_CONTROL_V1','userId',actor,'executionEnabled',false,'paymentEnabled',false,'providers',p);
END $body$;
CREATE FUNCTION gasbola_private.integration_control_save(p_provider text,p_revision bigint,p_request uuid,p_model text,p_calls integer,p_budget integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); prior gasbola_private.integration_policy_audit%ROWTYPE; policy gasbola_private.integration_provider_policy%ROWTYPE; outcome jsonb;
BEGIN
 IF p_provider IS NULL OR p_revision IS NULL OR p_revision<0 OR p_request IS NULL OR p_model IS NULL OR (p_model<>'' AND (p_model !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' OR p_model ~* '^(sk-|AIza|sb_|eyJ)')) OR p_calls IS NULL OR p_calls NOT BETWEEN 0 AND 100 OR p_budget IS NULL OR p_budget NOT BETWEEN 0 AND 1000000 OR ((p_calls=0) IS DISTINCT FROM (p_budget=0)) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 -- Serialize same-actor request IDs across different provider rows; lock role against revocation while committing.
 PERFORM 1 FROM gasbola_private.platform_admins a WHERE a.user_id=actor AND a.active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':'||p_request::text,0));
 SELECT * INTO prior FROM gasbola_private.integration_policy_audit WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.provider_id IS DISTINCT FROM p_provider OR prior.expected_revision IS DISTINCT FROM p_revision OR prior.model_id IS DISTINCT FROM p_model OR prior.daily_calls IS DISTINCT FROM p_calls OR prior.daily_budget_idr IS DISTINCT FROM p_budget THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 SELECT * INTO policy FROM gasbola_private.integration_provider_policy WHERE provider_id=p_provider FOR UPDATE;
 IF NOT FOUND OR (policy.capability NOT IN ('TEXT','IMAGE','VIDEO') AND p_model<>'') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF policy.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 UPDATE gasbola_private.integration_provider_policy SET model_id=p_model,daily_calls=p_calls,daily_budget_idr=p_budget,revision=revision+1,updated_at=clock_timestamp() WHERE provider_id=p_provider RETURNING * INTO policy;
 outcome:=jsonb_build_object('id',policy.provider_id,'revision',policy.revision,'executionEnabled',false);
 INSERT INTO gasbola_private.integration_policy_audit(actor_id,request_id,provider_id,expected_revision,model_id,daily_calls,daily_budget_idr,result) VALUES(actor,p_request,p_provider,p_revision,p_model,p_calls,p_budget,outcome);
 RETURN outcome;
END $body$;
CREATE FUNCTION public.get_integration_control() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.integration_control_read() $body$;
CREATE FUNCTION public.save_integration_policy(p_provider text,p_revision bigint,p_request uuid,p_model text,p_calls integer,p_budget integer) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.integration_control_save(p_provider,p_revision,p_request,p_model,p_calls,p_budget) $body$;
REVOKE ALL ON FUNCTION gasbola_private.integration_control_read(),gasbola_private.integration_control_save(text,bigint,uuid,text,integer,integer),public.get_integration_control(),public.save_integration_policy(text,bigint,uuid,text,integer,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.integration_control_read(),gasbola_private.integration_control_save(text,bigint,uuid,text,integer,integer),public.get_integration_control(),public.save_integration_policy(text,bigint,uuid,text,integer,integer) TO authenticated;
COMMIT;
