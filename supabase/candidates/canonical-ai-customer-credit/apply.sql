-- STEP-22 candidate. No balances, grants, prices or execution policies are changed on install.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.ai_customer_credit_policy(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO gasbola_private.ai_customer_credit_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_customer_credit_audit(
 request_id uuid PRIMARY KEY,
 admin_id uuid NOT NULL REFERENCES auth.users(id),
 target_id uuid NOT NULL REFERENCES auth.users(id) CHECK(target_id<>admin_id),
 modality text NOT NULL DEFAULT 'PROMOTION' CHECK(modality='PROMOTION'),
 kind text NOT NULL DEFAULT 'GRANT' CHECK(kind='GRANT'),
 units integer NOT NULL CHECK(units BETWEEN 1 AND 1000),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 3 AND 240),
 before_balance jsonb NOT NULL,
 receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(target_id,modality,request_id,kind)
   REFERENCES gasbola_private.ai_credit_event(actor_id,modality,request_id,kind)
);
CREATE INDEX ai_customer_credit_target_idx ON gasbola_private.ai_customer_credit_audit(target_id,created_at DESC);
CREATE INDEX ai_customer_credit_admin_idx ON gasbola_private.ai_customer_credit_audit(admin_id,created_at DESC);
ALTER TABLE gasbola_private.ai_customer_credit_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_customer_credit_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_customer_credit_policy,gasbola_private.ai_customer_credit_audit FROM PUBLIC,anon,authenticated,service_role;

-- Recovery is read-only, including when new allocations are disabled.
CREATE FUNCTION gasbola_private.ai_customer_credit_read(p_target uuid,p_request uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 a uuid:=gasbola_private.ai_entitlement_admin_actor();
 d jsonb:=gasbola_private.ai_entitlement_admin_read(null,p_target);
 history jsonb; prior jsonb;
BEGIN
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',h.request_id,'units',h.units,
   'createdAt',h.created_at,'reason',h.reason) ORDER BY h.created_at DESC,h.request_id),'[]'::jsonb)
 INTO history FROM (SELECT * FROM gasbola_private.ai_customer_credit_audit
   WHERE target_id=p_target ORDER BY created_at DESC,request_id LIMIT 5) h;
 SELECT receipt INTO prior FROM gasbola_private.ai_customer_credit_audit
 WHERE request_id=p_request AND admin_id=a AND target_id=p_target;
 RETURN jsonb_build_object('contract','GASBOLA_CUSTOMER_CREDIT_ADMIN_V1','actor',a,'target',p_target,
   'enabled',EXISTS(SELECT 1 FROM gasbola_private.ai_customer_credit_policy WHERE singleton AND enabled),
   'balance',jsonb_build_object('available',d->'available','held',d->'held','spent',d->'spent'),
   'history',history,'receipt',prior,'cashValue',false,'paymentsEnabled',false);
END $fn$;
CREATE FUNCTION public.get_ai_customer_credit_admin(p_target uuid,p_request uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $fn$
 SELECT gasbola_private.ai_customer_credit_read(p_target,p_request)
$fn$;

-- The gateway verifies the caller with Auth and the existing admin RPC before passing actor/session.
-- Only the gateway worker can execute. Recheck the live session and role under locks.
CREATE FUNCTION public.grant_ai_customer_credit_admin(p_actor uuid,p_session uuid,p_target uuid,
 p_request uuid,p_units integer,p_reason text,p_balance jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 prior gasbola_private.ai_customer_credit_audit%ROWTYPE;
 acct gasbola_private.ai_credit_account%ROWTYPE;
 enabled_now boolean; before_state jsonb; outcome jsonb;
 why text:=regexp_replace(p_reason,'^[[:space:]]+|[[:space:]]+$','','g');
 day_start timestamptz;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_actor IS NULL OR p_session IS NULL
    OR p_target IS NULL OR p_target=p_actor OR NOT gasbola_private.ai_customer_session(p_actor,p_session)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_request IS NULL OR p_units IS NULL OR p_units NOT BETWEEN 1 AND 1000 OR why IS NULL
    OR char_length(why) NOT BETWEEN 3 AND 240 OR why ~ '[[:cntrl:]]'
    OR jsonb_typeof(p_balance) IS DISTINCT FROM 'object'
 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 -- Serialize both daily counters and first grants to accounts without a ledger row.
 SELECT enabled INTO enabled_now FROM gasbola_private.ai_customer_credit_policy WHERE singleton FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 LOCK TABLE gasbola_private.platform_admins IN SHARE MODE;
 PERFORM 1 FROM gasbola_private.platform_admins m JOIN auth.sessions s ON s.user_id=m.user_id
   JOIN auth.users u ON u.id=m.user_id JOIN public.profiles p ON p.user_id=m.user_id
   WHERE m.user_id=p_actor AND m.active AND s.id=p_session AND NOT coalesce(u.is_anonymous,false)
     AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE OF s,u,p;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.profiles p JOIN auth.users u ON u.id=p.user_id WHERE p.user_id=p_target
   AND NOT coalesce(u.is_anonymous,false)
   AND NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins m WHERE m.user_id=p_target AND m.active)
   FOR SHARE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO prior FROM gasbola_private.ai_customer_credit_audit WHERE request_id=p_request;
 IF FOUND THEN
  IF prior.admin_id<>p_actor OR prior.target_id<>p_target OR prior.units<>p_units
     OR prior.reason<>why OR prior.before_balance IS DISTINCT FROM p_balance
  THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
  RETURN prior.receipt;
 END IF;
 IF enabled_now IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501'; END IF;
 INSERT INTO gasbola_private.ai_credit_account(actor_id) VALUES(p_target) ON CONFLICT DO NOTHING;
 SELECT * INTO STRICT acct FROM gasbola_private.ai_credit_account WHERE actor_id=p_target FOR UPDATE;
 before_state:=jsonb_build_object('available',acct.available,'held',acct.held,'spent',acct.spent);
 IF before_state IS DISTINCT FROM p_balance THEN RAISE EXCEPTION 'AI_CREDIT_STALE' USING ERRCODE='40001'; END IF;
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event WHERE actor_id=p_target
    AND modality='PROMOTION' AND request_id=p_request AND kind='GRANT')
 THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
 -- Reuse pilot ceilings. Reserve room for eventual release or capture of every open hold.
 day_start:=date_trunc('day',clock_timestamp(),'UTC');
 IF acct.available+acct.held+acct.spent+p_units>1000000000
    OR (SELECT coalesce(sum(units),0) FROM gasbola_private.ai_credit_event WHERE actor_id=p_target
        AND modality='PROMOTION' AND kind='GRANT' AND created_at>=day_start)+p_units>10000
    OR (SELECT coalesce(sum(units),0) FROM gasbola_private.ai_customer_credit_audit
        WHERE admin_id=p_actor AND created_at>=day_start)+p_units>10000
 THEN RAISE EXCEPTION 'AI_CREDIT_GRANT_LIMIT' USING ERRCODE='42501'; END IF;
 IF NOT gasbola_private.ai_customer_session(p_actor,p_session) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM gasbola_private.ai_credit_post(p_target,'PROMOTION',p_request,'GRANT',p_units);
 outcome:=jsonb_build_object('contract','GASBOLA_CUSTOMER_CREDIT_GRANT_V1','actor',p_actor,
   'target',p_target,'requestId',p_request,'units',p_units,'available',acct.available+p_units,
   'held',acct.held,'spent',acct.spent,'cashValue',false,'paymentsEnabled',false);
 INSERT INTO gasbola_private.ai_customer_credit_audit(request_id,admin_id,target_id,units,reason,before_balance,receipt)
 VALUES(p_request,p_actor,p_target,p_units,why,before_state,outcome);
 RETURN outcome;
END $fn$;
REVOKE ALL ON FUNCTION gasbola_private.ai_customer_credit_read(uuid,uuid),public.get_ai_customer_credit_admin(uuid,uuid),
 public.grant_ai_customer_credit_admin(uuid,uuid,uuid,uuid,integer,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_customer_credit_read(uuid,uuid),public.get_ai_customer_credit_admin(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.grant_ai_customer_credit_admin(uuid,uuid,uuid,uuid,integer,text,jsonb) TO service_role;
COMMIT;
