-- Candidate: paid AI admission ledger. Disabled by default. No secret, no external HTTP, no user credit charge.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.ai_skill_catalog(
 task_id text PRIMARY KEY,capability text NOT NULL CHECK(capability IN ('TEXT','IMAGE','VIDEO')),
 scope text NOT NULL CHECK(scope IN ('SELF','OWNER','CLUB','FINANCE')),context_mode text NOT NULL,
 execution_state text NOT NULL CHECK(execution_state IN ('TEXT_PILOT_CANDIDATE','BLOCKED_PENDING_ADAPTER')),version text NOT NULL
);
INSERT INTO gasbola_private.ai_skill_catalog(task_id,capability,scope,context_mode,execution_state,version) VALUES
('club.announcement','TEXT','CLUB','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('identity.bio','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('identity.playerBio','TEXT','SELF','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('identity.brandGuide','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('recruitment.caption','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('recruitment.onboarding','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('agenda.mabar','TEXT','CLUB','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('agenda.training','TEXT','CLUB','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('competition.preview','TEXT','CLUB','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('competition.report','TEXT','CLUB','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('competition.tactics','TEXT','CLUB','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('finance.summary','TEXT','FINANCE','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('media.caption','TEXT','CLUB','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('media.bulletin','TEXT','CLUB','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('media.calendar','TEXT','CLUB','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('sponsor.proposal','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('sponsor.contract','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('sponsor.outreach','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('sponsor.deliveryReport','TEXT','OWNER','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('membership.offer','TEXT','OWNER','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('merchandise.listing','TEXT','OWNER','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('academy.program','TEXT','OWNER','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('venue.offer','TEXT','OWNER','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('development.plan','TEXT','OWNER','USER_BRIEF','TEXT_PILOT_CANDIDATE','1.0.0'),
('report.narrative','TEXT','CLUB','CANONICAL_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('identity.photo','IMAGE','SELF','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('identity.logo','IMAGE','OWNER','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('identity.jersey','IMAGE','OWNER','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('recruitment.poster','IMAGE','CLUB','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('media.poster','IMAGE','CLUB','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('merchandise.photo','IMAGE','OWNER','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0'),
('media.video','VIDEO','CLUB','ASSET_REQUIRED','BLOCKED_PENDING_ADAPTER','1.0.0');
CREATE TABLE gasbola_private.ai_execution_policy(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,provider_id text REFERENCES gasbola_private.integration_provider_policy(provider_id),
 daily_budget_idr integer NOT NULL DEFAULT 0 CHECK(daily_budget_idr BETWEEN 0 AND 1000000),
 estimated_idr_per_call integer NOT NULL DEFAULT 0 CHECK(estimated_idr_per_call BETWEEN 0 AND 1000000),
 user_daily_calls integer NOT NULL DEFAULT 0 CHECK(user_daily_calls BETWEEN 0 AND 20),
 max_tokens integer NOT NULL DEFAULT 512 CHECK(max_tokens BETWEEN 64 AND 2048),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 CHECK(NOT enabled OR (provider_id IN ('GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT') AND daily_budget_idr>0 AND estimated_idr_per_call BETWEEN 1 AND daily_budget_idr AND user_daily_calls>0))
);
INSERT INTO gasbola_private.ai_execution_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_gateway_jobs(
 actor_id uuid NOT NULL REFERENCES auth.users(id),request_id uuid NOT NULL,session_id uuid NOT NULL,
 club_id uuid REFERENCES public.clubs(id),task_id text NOT NULL REFERENCES gasbola_private.ai_skill_catalog(task_id),skill_version text NOT NULL,
 input_digest text NOT NULL CHECK(input_digest ~ '^[a-f0-9]{64}$'),provider_id text NOT NULL REFERENCES gasbola_private.integration_provider_policy(provider_id),
 model_id text NOT NULL,provider_revision bigint NOT NULL,policy_revision bigint NOT NULL,max_tokens integer NOT NULL,
 estimated_idr integer NOT NULL CHECK(estimated_idr>0),budget_day date NOT NULL,
 status text NOT NULL CHECK(status IN ('RESERVED','RUNNING','SUCCEEDED','UNKNOWN')),
 output jsonb,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id),
 CHECK((status='SUCCEEDED' AND jsonb_typeof(output)='object' AND octet_length(output::text)<=16000) OR (status<>'SUCCEEDED' AND output IS NULL))
);
CREATE INDEX ai_gateway_jobs_budget_idx ON gasbola_private.ai_gateway_jobs(budget_day,provider_id,actor_id);
ALTER TABLE gasbola_private.ai_skill_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_execution_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_gateway_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_skill_catalog,gasbola_private.ai_execution_policy,gasbola_private.ai_gateway_jobs FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.ai_gateway_scope(p_actor uuid,p_task text,p_club uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=p_task AND s.execution_state='TEXT_PILOT_CANDIDATE' AND
 ((s.scope='SELF' AND p_club IS NULL AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=p_actor)) OR
 (s.scope<>'SELF' AND EXISTS(SELECT 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.user_id=p_actor AND m.status='APPROVED'
 AND (m.role='OWNER' OR (s.scope='CLUB' AND m.role='MATCH_ADMIN') OR (s.scope='FINANCE' AND m.role='TREASURER'))))))
$body$;
CREATE FUNCTION gasbola_private.ai_gateway_reserve(p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; cfg gasbola_private.ai_execution_policy%ROWTYPE; provider gasbola_private.integration_provider_policy%ROWTYPE; j gasbola_private.ai_gateway_jobs%ROWTYPE; day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; provider_total bigint; provider_calls bigint; user_calls bigint;
BEGIN
 IF sess IS NULL OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_gateway_scope(actor,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF j.session_id<>sess OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.provider_revision IS DISTINCT FROM p_provider_revision OR j.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',true);
 END IF;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO provider FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT' FOR SHARE;
 IF NOT FOUND OR provider.model_id='' OR provider.daily_calls<=0 OR provider.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 IF cfg.revision IS DISTINCT FROM p_policy_revision OR provider.revision IS DISTINCT FROM p_provider_revision OR cfg.estimated_idr_per_call IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(estimated_idr),0),coalesce(sum(estimated_idr) FILTER(WHERE provider_id=provider.provider_id),0),count(*) FILTER(WHERE provider_id=provider.provider_id),count(*) FILTER(WHERE actor_id=actor)
 INTO total,provider_total,provider_calls,user_calls FROM gasbola_private.ai_gateway_jobs WHERE budget_day=day;
 IF total+cfg.estimated_idr_per_call>cfg.daily_budget_idr OR provider_total+cfg.estimated_idr_per_call>provider.daily_budget_idr OR provider_calls>=provider.daily_calls OR user_calls>=cfg.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_gateway_jobs(actor_id,request_id,session_id,club_id,task_id,skill_version,input_digest,provider_id,model_id,provider_revision,policy_revision,max_tokens,estimated_idr,budget_day,status)
 SELECT actor,p_request,sess,p_club,p_task,version,p_digest,provider.provider_id,provider.model_id,provider.revision,cfg.revision,cfg.max_tokens,cfg.estimated_idr_per_call,day,'RESERVED' FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task RETURNING * INTO j;
 RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',false);
END $body$;
CREATE FUNCTION public.reserve_ai_gateway_job(p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_reserve(p_request,p_task,p_club,p_digest,p_policy_revision,p_provider_revision,p_estimate) $body$;
CREATE FUNCTION gasbola_private.ai_gateway_claim(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE cfg gasbola_private.ai_execution_policy%ROWTYPE;j gasbola_private.ai_gateway_jobs%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE;
BEGIN
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.status<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'status',j.status);END IF;
 IF NOT cfg.enabled OR cfg.revision<>j.policy_revision OR cfg.provider_id<>j.provider_id OR j.created_at<clock_timestamp()-interval '5 minutes' OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR NOT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=j.session_id AND s.user_id=j.actor_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND NOT coalesce(u.is_anonymous,false)) OR NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=j.actor_id AND a.active) OR NOT gasbola_private.ai_gateway_scope(j.actor_id,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=j.provider_id FOR SHARE;
 IF NOT FOUND OR p.revision<>j.provider_revision OR p.model_id<>j.model_id THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_gateway_jobs SET status='RUNNING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'clubId',j.club_id,'provider',j.provider_id,'model',j.model_id,'maxTokens',j.max_tokens,'inputDigest',j.input_digest,'estimatedIdr',j.estimated_idr,'status','RUNNING');
END $body$;
CREATE FUNCTION public.claim_ai_gateway_job(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;RETURN gasbola_private.ai_gateway_claim(p_actor,p_request,p_digest);END $body$;
CREATE FUNCTION gasbola_private.ai_gateway_settle(p_actor uuid,p_request uuid,p_status text,p_output jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE j gasbola_private.ai_gateway_jobs%ROWTYPE;
BEGIN
 IF p_status IS NULL OR p_status NOT IN ('SUCCEEDED','UNKNOWN') OR (p_status='UNKNOWN' AND p_output IS NOT NULL) OR (p_status='SUCCEEDED' AND (jsonb_typeof(p_output) IS DISTINCT FROM 'object' OR octet_length(p_output::text)>16000)) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.status=p_status AND j.output IS NOT DISTINCT FROM p_output THEN RETURN jsonb_build_object('status',j.status,'replayed',true);END IF;
 IF j.status<>'RUNNING' OR (p_status='SUCCEEDED' AND (p_output->>'task' IS DISTINCT FROM j.task_id OR p_output->>'version' IS DISTINCT FROM j.skill_version OR p_output->'reviewRequired' IS DISTINCT FROM 'true'::jsonb)) THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023';END IF;
 UPDATE gasbola_private.ai_gateway_jobs SET status=p_status,output=p_output,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('status',p_status,'replayed',false);
END $body$;
CREATE FUNCTION public.settle_ai_gateway_job(p_actor uuid,p_request uuid,p_status text,p_output jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$ BEGIN IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;RETURN gasbola_private.ai_gateway_settle(p_actor,p_request,p_status,p_output);END $body$;
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_scope(uuid,text,uuid),gasbola_private.ai_gateway_reserve(uuid,text,uuid,text,bigint,bigint,integer),public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer),gasbola_private.ai_gateway_claim(uuid,uuid,text),public.claim_ai_gateway_job(uuid,uuid,text),gasbola_private.ai_gateway_settle(uuid,uuid,text,jsonb),public.settle_ai_gateway_job(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_reserve(uuid,text,uuid,text,bigint,bigint,integer),public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_gateway_job(uuid,uuid,text),public.settle_ai_gateway_job(uuid,uuid,text,jsonb) TO service_role;
CREATE FUNCTION gasbola_private.ai_gateway_quote(p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); cfg gasbola_private.ai_execution_policy%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE; member_role text;
BEGIN
 IF NOT gasbola_private.ai_gateway_scope(actor,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT';
 IF NOT FOUND OR p.model_id='' OR p.daily_calls<=0 OR p.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_AI_QUOTE_V1','actor',actor,'task',p_task,'clubId',p_club,'role',member_role,'provider',p.provider_id,'model',p.model_id,'maxTokens',cfg.max_tokens,'policyRevision',cfg.revision,'providerRevision',p.revision,'estimatedIdr',cfg.estimated_idr_per_call,'actualBillingVerified',false);
END $body$;
CREATE FUNCTION public.quote_ai_gateway_job(p_task text,p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_quote(p_task,p_club) $body$;
CREATE FUNCTION gasbola_private.ai_gateway_status(p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor();j gasbola_private.ai_gateway_jobs%ROWTYPE;
BEGIN
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_request;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','NOT_FOUND');END IF;
 IF NOT gasbola_private.ai_gateway_scope(actor,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'estimatedIdr',j.estimated_idr,'output',j.output,'reviewRequired',true);
END $body$;
CREATE FUNCTION public.get_ai_gateway_job(p_request uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_status(p_request) $body$;
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_quote(text,uuid),public.quote_ai_gateway_job(text,uuid),gasbola_private.ai_gateway_status(uuid),public.get_ai_gateway_job(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_quote(text,uuid),public.quote_ai_gateway_job(text,uuid),gasbola_private.ai_gateway_status(uuid),public.get_ai_gateway_job(uuid) TO authenticated;
COMMIT;
