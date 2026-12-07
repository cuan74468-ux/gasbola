-- Candidate: paid AI admission ledger. Disabled by default. No secret, no external HTTP, no user credit charge.
BEGIN;
SET LOCAL lock_timeout='5s';
-- Candidate only: register AIport in the existing non-secret policy catalog.
INSERT INTO gasbola_private.integration_provider_policy(provider_id,capability,label) VALUES ('AIPORT_TEXT','TEXT','AIport');
ALTER TABLE gasbola_private.integration_provider_policy ADD CONSTRAINT ai_gateway_no_aiport_key_as_model CHECK(model_id !~* '^aip_');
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
 CHECK(NOT enabled OR (provider_id IN ('GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','AIPORT_TEXT') AND daily_budget_idr>0 AND estimated_idr_per_call BETWEEN 1 AND daily_budget_idr AND user_daily_calls>0))
);
INSERT INTO gasbola_private.ai_execution_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_task_policy(
 task_id text PRIMARY KEY REFERENCES gasbola_private.ai_skill_catalog(task_id),
 provider_id text NOT NULL REFERENCES gasbola_private.integration_provider_policy(provider_id),
 model_id text NOT NULL CHECK(model_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' AND model_id !~* '^(sk-|AIza|sb_|eyJ|aip_)'),
 estimated_idr integer NOT NULL CHECK(estimated_idr BETWEEN 1 AND 1000000),
 max_tokens integer NOT NULL CHECK(max_tokens BETWEEN 64 AND 2048)
);
CREATE TABLE gasbola_private.ai_policy_audit(
 actor_id uuid NOT NULL REFERENCES auth.users(id),request_id uuid NOT NULL,
 expected_revision bigint NOT NULL UNIQUE,change jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id)
);
ALTER TABLE gasbola_private.ai_task_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_policy_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_task_policy,gasbola_private.ai_policy_audit FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE gasbola_private.ai_gateway_jobs(
 actor_id uuid NOT NULL REFERENCES auth.users(id),request_id uuid NOT NULL,session_id uuid NOT NULL,
 club_id uuid REFERENCES public.clubs(id),task_id text NOT NULL REFERENCES gasbola_private.ai_skill_catalog(task_id),skill_version text NOT NULL,
 input_digest text NOT NULL CHECK(input_digest ~ '^[a-f0-9]{64}$'),provider_id text NOT NULL REFERENCES gasbola_private.integration_provider_policy(provider_id),
 model_id text NOT NULL,provider_revision bigint NOT NULL,policy_revision bigint NOT NULL,max_tokens integer NOT NULL,
 estimated_idr integer NOT NULL CHECK(estimated_idr>0),credit_units integer NOT NULL CHECK(credit_units BETWEEN 0 AND 100000),budget_day date NOT NULL,
 status text NOT NULL CHECK(status IN ('RESERVED','RUNNING','SUCCEEDED','UNKNOWN','CANCELLED')),
 output jsonb,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id),
 CHECK((status='SUCCEEDED' AND jsonb_typeof(output)='object' AND octet_length(output::text)<=16000) OR (status<>'SUCCEEDED' AND output IS NULL))
);
CREATE INDEX ai_gateway_jobs_actor_history_idx ON gasbola_private.ai_gateway_jobs(actor_id,created_at DESC,request_id DESC);
CREATE INDEX ai_gateway_jobs_budget_idx ON gasbola_private.ai_gateway_jobs(budget_day,provider_id,actor_id);
ALTER TABLE gasbola_private.ai_skill_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_execution_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_gateway_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_skill_catalog,gasbola_private.ai_execution_policy,gasbola_private.ai_gateway_jobs FROM PUBLIC,anon,authenticated,service_role;

-- Media is a separate default-off, server-only candidate sharing the global budget.
CREATE TABLE gasbola_private.ai_media_policy(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false,
 daily_budget_idr integer NOT NULL DEFAULT 0 CHECK(daily_budget_idr BETWEEN 0 AND 1000000),
 revision bigint NOT NULL DEFAULT 0 CHECK(revision>=0),
 CHECK(NOT enabled OR daily_budget_idr>0)
);
INSERT INTO gasbola_private.ai_media_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_media_task_policy(
 task_id text PRIMARY KEY REFERENCES gasbola_private.ai_skill_catalog(task_id),
 mode text NOT NULL CHECK(mode IN ('TEXT_IMAGE','EDIT_IMAGE','TEXT_VIDEO')),
 model_id text NOT NULL,
 resolution text NOT NULL,
 estimated_idr integer NOT NULL CHECK(estimated_idr BETWEEN 1 AND 1000000),
 CHECK((mode='TEXT_IMAGE' AND model_id='gpt-image-2' AND resolution='1k') OR
 (mode='EDIT_IMAGE' AND model_id='gpt-image-2-img2img' AND resolution='1k') OR
 (mode='TEXT_VIDEO' AND model_id='seedance-2.0-fast' AND resolution='720p'))
);
CREATE TABLE gasbola_private.ai_media_jobs(
 actor_id uuid NOT NULL REFERENCES auth.users(id),request_id uuid NOT NULL,session_id uuid NOT NULL,
 club_id uuid REFERENCES public.clubs(id),task_id text NOT NULL REFERENCES gasbola_private.ai_skill_catalog(task_id),skill_version text NOT NULL,
 input_digest text NOT NULL CHECK(input_digest ~ '^[a-f0-9]{64}$'),capability text NOT NULL CHECK(capability IN ('IMAGE','VIDEO')),
 mode text NOT NULL,model_id text NOT NULL,resolution text NOT NULL,policy_revision bigint NOT NULL,media_revision bigint NOT NULL,
 estimated_idr integer NOT NULL CHECK(estimated_idr>0),credit_units integer NOT NULL CHECK(credit_units BETWEEN 0 AND 100000),budget_day date NOT NULL,
 state text NOT NULL CHECK(state IN ('RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED','CANCELLED')),
 provider_job_id text UNIQUE CHECK(provider_job_id ~ '^job_[A-Za-z0-9_-]{4,120}$'),
 storage_path text,asset_digest text,asset_mime text,asset_bytes integer,
 import_lease uuid,import_session uuid,import_expires_at timestamptz,
 CHECK((state='IMPORTING' AND import_lease IS NOT NULL AND import_session IS NOT NULL AND import_expires_at IS NOT NULL) OR (state<>'IMPORTING' AND import_lease IS NULL AND import_session IS NULL AND import_expires_at IS NULL)),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,request_id),
 CHECK((state IN ('RESERVED','SUBMITTING','UNKNOWN','CANCELLED') AND provider_job_id IS NULL) OR (state IN ('PENDING','PROCESSING','IMPORTING','PROVIDER_FAILED','IMPORTED') AND provider_job_id IS NOT NULL)),
 CHECK((state='IMPORTED' AND storage_path IS NOT NULL AND asset_digest IS NOT NULL AND asset_mime IS NOT NULL AND asset_bytes IS NOT NULL) OR (state<>'IMPORTED' AND storage_path IS NULL AND asset_digest IS NULL AND asset_mime IS NULL AND asset_bytes IS NULL))
);
CREATE INDEX ai_media_jobs_budget_idx ON gasbola_private.ai_media_jobs(budget_day,actor_id);
ALTER TABLE gasbola_private.ai_media_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_media_task_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_media_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_media_policy,gasbola_private.ai_media_task_policy,gasbola_private.ai_media_jobs FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION gasbola_private.ai_gateway_scope(p_actor uuid,p_task text,p_club uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$
 SELECT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=p_task AND s.execution_state='TEXT_PILOT_CANDIDATE' AND
 ((s.scope='SELF' AND p_club IS NULL AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=p_actor)) OR
 (s.scope<>'SELF' AND EXISTS(SELECT 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id
 WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.user_id=p_actor AND m.status='APPROVED'
 AND (m.role='OWNER' OR (s.scope='CLUB' AND m.role='MATCH_ADMIN') OR (s.scope='FINANCE' AND m.role='TREASURER'))))))
$body$;
CREATE FUNCTION gasbola_private.ai_gateway_reserve(p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; cfg gasbola_private.ai_execution_policy%ROWTYPE; provider gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE; j gasbola_private.ai_gateway_jobs%ROWTYPE; day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; provider_total bigint; provider_calls bigint; user_calls bigint;
BEGIN
 IF sess IS NULL OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_gateway_scope(actor,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF j.session_id<>sess OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.provider_revision IS DISTINCT FROM p_provider_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',true);
 END IF;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO provider FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT' FOR SHARE;
 IF NOT FOUND OR provider.model_id='' OR provider.daily_calls<=0 OR provider.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=p_task AND provider_id=cfg.provider_id;
 IF NOT FOUND OR task_policy.estimated_idr>cfg.estimated_idr_per_call OR task_policy.max_tokens>cfg.max_tokens THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF cfg.revision IS DISTINCT FROM p_policy_revision OR provider.revision IS DISTINCT FROM p_provider_revision OR task_policy.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(estimated_idr),0),coalesce(sum(estimated_idr) FILTER(WHERE provider_id=provider.provider_id),0),count(*) FILTER(WHERE provider_id=provider.provider_id),count(*) FILTER(WHERE actor_id=actor)
 INTO total,provider_total,provider_calls,user_calls FROM gasbola_private.ai_gateway_jobs WHERE budget_day=day;
 SELECT total+coalesce(sum(m.estimated_idr),0),user_calls+count(*) FILTER(WHERE m.actor_id=actor) INTO total,user_calls FROM gasbola_private.ai_media_jobs m WHERE m.budget_day=day;
 IF total+task_policy.estimated_idr>cfg.daily_budget_idr OR provider_total+task_policy.estimated_idr>provider.daily_budget_idr OR provider_calls>=provider.daily_calls OR user_calls>=cfg.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_gateway_jobs(actor_id,request_id,session_id,club_id,task_id,skill_version,input_digest,provider_id,model_id,provider_revision,policy_revision,max_tokens,estimated_idr,credit_units,budget_day,status)
 SELECT actor,p_request,sess,p_club,p_task,version,p_digest,provider.provider_id,task_policy.model_id,provider.revision,cfg.revision,task_policy.max_tokens,task_policy.estimated_idr,p_credit_units,day,'RESERVED' FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task RETURNING * INTO j;
 RETURN jsonb_build_object('status',j.status,'requestId',j.request_id,'estimatedIdr',j.estimated_idr,'replayed',false);
END $body$;
CREATE FUNCTION public.reserve_ai_gateway_job(p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_provider_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_reserve(p_request,p_task,p_club,p_digest,p_policy_revision,p_provider_revision,p_estimate,p_credit_units) $body$;
CREATE FUNCTION gasbola_private.ai_gateway_claim(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE cfg gasbola_private.ai_execution_policy%ROWTYPE;j gasbola_private.ai_gateway_jobs%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE;
BEGIN
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO j FROM gasbola_private.ai_gateway_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.status<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'status',j.status);END IF;
 IF NOT cfg.enabled OR cfg.revision<>j.policy_revision OR cfg.provider_id<>j.provider_id OR j.created_at<clock_timestamp()-interval '5 minutes' OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR NOT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id=j.session_id AND s.user_id=j.actor_id AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) AND NOT coalesce(u.is_anonymous,false)) OR NOT EXISTS(SELECT 1 FROM gasbola_private.platform_admins a WHERE a.user_id=j.actor_id AND a.active) OR NOT gasbola_private.ai_gateway_scope(j.actor_id,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=j.provider_id FOR SHARE;
 IF NOT FOUND OR p.revision<>j.provider_revision THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=j.task_id AND provider_id=j.provider_id;
 IF NOT FOUND OR task_policy.model_id<>j.model_id OR task_policy.max_tokens<>j.max_tokens OR task_policy.estimated_idr<>j.estimated_idr THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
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
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_scope(uuid,text,uuid),gasbola_private.ai_gateway_reserve(uuid,text,uuid,text,bigint,bigint,integer,integer),public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer,integer),gasbola_private.ai_gateway_claim(uuid,uuid,text),public.claim_ai_gateway_job(uuid,uuid,text),gasbola_private.ai_gateway_settle(uuid,uuid,text,jsonb),public.settle_ai_gateway_job(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_reserve(uuid,text,uuid,text,bigint,bigint,integer,integer),public.reserve_ai_gateway_job(uuid,text,uuid,text,bigint,bigint,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_gateway_job(uuid,uuid,text),public.settle_ai_gateway_job(uuid,uuid,text,jsonb) TO service_role;
CREATE FUNCTION gasbola_private.ai_gateway_quote(p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); cfg gasbola_private.ai_execution_policy%ROWTYPE; p gasbola_private.integration_provider_policy%ROWTYPE; task_policy gasbola_private.ai_task_policy%ROWTYPE; member_role text;
BEGIN
 IF NOT gasbola_private.ai_gateway_scope(actor,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO cfg FROM gasbola_private.ai_execution_policy WHERE singleton;
 IF NOT cfg.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO p FROM gasbola_private.integration_provider_policy WHERE provider_id=cfg.provider_id AND capability='TEXT';
 IF NOT FOUND OR p.model_id='' OR p.daily_calls<=0 OR p.daily_budget_idr<=0 THEN RAISE EXCEPTION 'AI_POLICY_INVALID' USING ERRCODE='42501';END IF;
 SELECT * INTO task_policy FROM gasbola_private.ai_task_policy WHERE task_id=p_task AND provider_id=cfg.provider_id;
 IF NOT FOUND OR task_policy.estimated_idr>cfg.estimated_idr_per_call OR task_policy.max_tokens>cfg.max_tokens THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_AI_QUOTE_V1','actor',actor,'task',p_task,'clubId',p_club,'role',member_role,'provider',p.provider_id,'model',task_policy.model_id,'maxTokens',task_policy.max_tokens,'policyRevision',cfg.revision,'providerRevision',p.revision,'estimatedIdr',task_policy.estimated_idr,'creditUnits',gasbola_private.ai_credit_quote_units(p_task),'actualBillingVerified',false);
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
CREATE FUNCTION gasbola_private.ai_gateway_history(p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); jobs jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 OR NOT gasbola_private.ai_gateway_scope(actor,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'status',j.status,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs
 FROM (SELECT * FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $body$;
CREATE FUNCTION public.list_my_ai_gateway_jobs(p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_history(p_task,p_club,p_limit) $body$;
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_history(text,uuid,integer),public.list_my_ai_gateway_jobs(text,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_history(text,uuid,integer),public.list_my_ai_gateway_jobs(text,uuid,integer) TO authenticated;
CREATE FUNCTION public.get_ai_gateway_job(p_request uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_status(p_request) $body$;
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_quote(text,uuid),public.quote_ai_gateway_job(text,uuid),gasbola_private.ai_gateway_status(uuid),public.get_ai_gateway_job(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_quote(text,uuid),public.quote_ai_gateway_job(text,uuid),gasbola_private.ai_gateway_status(uuid),public.get_ai_gateway_job(uuid) TO authenticated;
-- Draft controls cannot activate execution. Every change invalidates outstanding quotes.
CREATE FUNCTION gasbola_private.ai_gateway_control_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); g jsonb; routes jsonb;
BEGIN
 SELECT jsonb_build_object('enabled',enabled,'provider',provider_id,'dailyBudgetIdr',daily_budget_idr,'maxEstimatedIdr',estimated_idr_per_call,'userDailyCalls',user_daily_calls,'maxTokens',max_tokens,'revision',revision) INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT coalesce(jsonb_agg(jsonb_build_object('task',s.task_id,'capability',s.capability,'state',s.execution_state,'provider',p.provider_id,'model',p.model_id,'estimatedIdr',p.estimated_idr,'maxTokens',p.max_tokens) ORDER BY s.task_id),'[]'::jsonb) INTO routes FROM gasbola_private.ai_skill_catalog s LEFT JOIN gasbola_private.ai_task_policy p ON p.task_id=s.task_id;
 RETURN jsonb_build_object('contract','GASBOLA_AI_CONTROL_V1','actor',actor,'policy',g,'routes',routes,'actualBillingVerified',false);
END $body$;
CREATE FUNCTION public.get_ai_gateway_control() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_control_read() $body$;
CREATE FUNCTION gasbola_private.ai_gateway_control_save(p_request uuid,p_revision bigint,p_change jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); g gasbola_private.ai_execution_policy%ROWTYPE; prior gasbola_private.ai_policy_audit%ROWTYPE; k text; ks text[]; cost integer; tokens integer; daily integer; calls integer; provider text; model text; task text; result jsonb; media_cfg gasbola_private.ai_media_policy%ROWTYPE; media_mode text; media_resolution text; credit_enabled boolean; promo_today bigint;
BEGIN
 IF p_request IS NULL OR p_revision IS NULL OR p_revision<0 OR jsonb_typeof(p_change) IS DISTINCT FROM 'object' OR octet_length(p_change::text)>2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO prior FROM gasbola_private.ai_policy_audit WHERE actor_id=actor AND request_id=p_request;
 IF FOUND THEN
  IF prior.expected_revision<>p_revision OR prior.change IS DISTINCT FROM p_change THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN prior.result;
 END IF;
 IF g.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
 IF p_change->>'kind'='MEDIA_DISABLE' AND p_change='{"kind":"MEDIA_DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_media_policy SET enabled=false,revision=revision+1 WHERE singleton;
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSIF p_change->>'kind'='DISABLE' AND p_change='{"kind":"DISABLE"}'::jsonb THEN
  UPDATE gasbola_private.ai_execution_policy SET enabled=false,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
 ELSE
  IF g.enabled THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
  IF p_change->>'kind'='GLOBAL' THEN
   ks:=ARRAY['kind','provider','dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'provider') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['dailyBudgetIdr','maxEstimatedIdr','userDailyCalls','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   provider:=p_change->>'provider';daily:=(p_change->>'dailyBudgetIdr')::integer;cost:=(p_change->>'maxEstimatedIdr')::integer;calls:=(p_change->>'userDailyCalls')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF provider NOT IN ('GEMINI_TEXT','DEEPSEEK_TEXT','CLAUDE_TEXT','AIPORT_TEXT') OR daily NOT BETWEEN 1 AND 1000000 OR cost NOT BETWEEN 1 AND daily OR calls NOT BETWEEN 1 AND 20 OR tokens NOT BETWEEN 64 AND 2048 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_execution_policy SET provider_id=provider,daily_budget_idr=daily,estimated_idr_per_call=cost,user_daily_calls=calls,max_tokens=tokens,revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind' IN ('CREDIT_PRICE','CREDIT_GRANT') THEN
   -- Global policy lock precedes credit policy/account locks, like reservation.
   SELECT enabled INTO credit_enabled FROM gasbola_private.ai_credit_policy WHERE singleton FOR UPDATE;
   IF credit_enabled IS DISTINCT FROM false THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF p_change->>'kind'='CREDIT_PRICE' THEN
    ks:=ARRAY['kind','task','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,6}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    task:=p_change->>'task';cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 100000 OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=task AND (s.execution_state='TEXT_PILOT_CANDIDATE' OR s.task_id IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video'))) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    INSERT INTO gasbola_private.ai_credit_price(task_id,units) VALUES(task,cost) ON CONFLICT(task_id) DO UPDATE SET units=excluded.units;
   ELSE
    -- Self-only, noncash pilot allocation; no recipient field or top-up endpoint.
    ks:=ARRAY['kind','units'];
    IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'units') IS DISTINCT FROM 'number' OR (p_change->>'units') !~ '^[0-9]{1,4}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    cost:=(p_change->>'units')::integer;
    IF cost NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
    SELECT coalesce(sum(units),0) INTO promo_today FROM gasbola_private.ai_credit_event WHERE actor_id=actor AND modality='PROMOTION' AND kind='GRANT' AND created_at>=date_trunc('day',clock_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
    IF promo_today+cost>10000 THEN RAISE EXCEPTION 'AI_CREDIT_GRANT_LIMIT' USING ERRCODE='42501';END IF;
    PERFORM gasbola_private.ai_credit_post(actor,'PROMOTION',p_request,'GRANT',cost);
   END IF;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_GLOBAL' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   IF NOT(p_change ?& ARRAY['kind','dailyBudgetIdr']) OR p_change-ARRAY['kind','dailyBudgetIdr']<>'{}'::jsonb OR jsonb_typeof(p_change->'dailyBudgetIdr') IS DISTINCT FROM 'number' OR (p_change->>'dailyBudgetIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   daily:=(p_change->>'dailyBudgetIdr')::integer;
   IF daily NOT BETWEEN 1 AND g.daily_budget_idr THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.ai_media_policy SET daily_budget_idr=daily,revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='MEDIA_TASK' THEN
   SELECT * INTO media_cfg FROM gasbola_private.ai_media_policy WHERE singleton FOR UPDATE;
   IF media_cfg.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' THEN RAISE EXCEPTION 'DISABLE_BEFORE_EDIT' USING ERRCODE='42501';END IF;
   ks:=ARRAY['kind','task','estimatedIdr'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'estimatedIdr') IS DISTINCT FROM 'number' OR (p_change->>'estimatedIdr') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   task:=p_change->>'task';cost:=(p_change->>'estimatedIdr')::integer;
   IF task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR cost NOT BETWEEN 1 AND least(g.estimated_idr_per_call,media_cfg.daily_budget_idr) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   media_mode:=CASE WHEN task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END;
   model:=CASE WHEN task='media.video' THEN 'seedance-2.0-fast' ELSE 'gpt-image-2' END;
   media_resolution:=CASE WHEN task='media.video' THEN '720p' ELSE '1k' END;
   INSERT INTO gasbola_private.ai_media_task_policy(task_id,mode,model_id,resolution,estimated_idr) VALUES(task,media_mode,model,media_resolution,cost) ON CONFLICT(task_id) DO UPDATE SET mode=excluded.mode,model_id=excluded.model_id,resolution=excluded.resolution,estimated_idr=excluded.estimated_idr;
   UPDATE gasbola_private.ai_media_policy SET revision=revision+1 WHERE singleton;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSIF p_change->>'kind'='TASK' THEN
   ks:=ARRAY['kind','task','model','estimatedIdr','maxTokens'];
   IF NOT(p_change ?& ks) OR p_change-ks<>'{}'::jsonb OR jsonb_typeof(p_change->'task') IS DISTINCT FROM 'string' OR jsonb_typeof(p_change->'model') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   FOREACH k IN ARRAY ARRAY['estimatedIdr','maxTokens'] LOOP
    IF jsonb_typeof(p_change->k) IS DISTINCT FROM 'number' OR (p_change->>k) !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   END LOOP;
   task:=p_change->>'task';model:=p_change->>'model';cost:=(p_change->>'estimatedIdr')::integer;tokens:=(p_change->>'maxTokens')::integer;
   IF g.provider_id IS NULL OR NOT EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog WHERE task_id=task AND execution_state='TEXT_PILOT_CANDIDATE') OR model !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$' OR model ~* '^(sk-|AIza|sb_|eyJ|aip_)' OR cost NOT BETWEEN 1 AND g.estimated_idr_per_call OR tokens NOT BETWEEN 64 AND g.max_tokens THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
   INSERT INTO gasbola_private.ai_task_policy(task_id,provider_id,model_id,estimated_idr,max_tokens) VALUES(task,g.provider_id,model,cost,tokens) ON CONFLICT(task_id) DO UPDATE SET provider_id=excluded.provider_id,model_id=excluded.model_id,estimated_idr=excluded.estimated_idr,max_tokens=excluded.max_tokens;
   UPDATE gasbola_private.ai_execution_policy SET revision=revision+1 WHERE singleton RETURNING revision INTO g.revision;
  ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 END IF;
 result:=jsonb_build_object('revision',g.revision,'executionEnabled',false);
 INSERT INTO gasbola_private.ai_policy_audit(actor_id,request_id,expected_revision,change,result) VALUES(actor,p_request,p_revision,p_change,result);
 RETURN result;
END $body$;
CREATE FUNCTION public.save_ai_gateway_control(p_request uuid,p_revision bigint,p_change jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.ai_gateway_control_save(p_request,p_revision,p_change) $body$;
REVOKE ALL ON FUNCTION gasbola_private.ai_gateway_control_read(),public.get_ai_gateway_control(),gasbola_private.ai_gateway_control_save(uuid,bigint,jsonb),public.save_ai_gateway_control(uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_gateway_control_read(),public.get_ai_gateway_control(),gasbola_private.ai_gateway_control_save(uuid,bigint,jsonb),public.save_ai_gateway_control(uuid,bigint,jsonb) TO authenticated;
CREATE FUNCTION gasbola_private.ai_media_scope(p_actor uuid,p_session uuid,p_task text,p_club uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $media_scope$
 SELECT EXISTS(SELECT 1 FROM auth.sessions z JOIN auth.users u ON u.id=z.user_id JOIN gasbola_private.platform_admins a ON a.user_id=u.id
 WHERE z.id=p_session AND z.user_id=p_actor AND a.active AND NOT coalesce(u.is_anonymous,false) AND (z.not_after IS NULL OR z.not_after>clock_timestamp()))
 AND EXISTS(SELECT 1 FROM gasbola_private.ai_skill_catalog s WHERE s.task_id=p_task AND s.capability IN ('IMAGE','VIDEO') AND
 ((s.scope='SELF' AND p_club IS NULL AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=p_actor)) OR
 (s.scope<>'SELF' AND EXISTS(SELECT 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.user_id=p_actor AND m.status='APPROVED' AND (m.role='OWNER' OR (s.scope='CLUB' AND m.role='MATCH_ADMIN'))))))
$media_scope$;
-- Trusted worker only. This is not a user-facing paid endpoint. Exact quote/consent and reference verification must precede reservation.
CREATE FUNCTION public.reserve_ai_media_job(p_actor uuid,p_session uuid,p_request uuid,p_task text,p_club uuid,p_digest text,p_policy_revision bigint,p_media_revision bigint,p_estimate integer,p_credit_units integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_reserve$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; s gasbola_private.ai_skill_catalog%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE; d date:=(clock_timestamp() AT TIME ZONE 'UTC')::date; total bigint; media_total bigint; calls bigint;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR p_request IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' OR NOT gasbola_private.ai_media_scope(p_actor,p_session,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF FOUND THEN
  IF j.session_id<>p_session OR j.task_id<>p_task OR j.club_id IS DISTINCT FROM p_club OR j.input_digest<>p_digest OR j.policy_revision IS DISTINCT FROM p_policy_revision OR j.media_revision IS DISTINCT FROM p_media_revision OR j.estimated_idr IS DISTINCT FROM p_estimate OR j.credit_units IS DISTINCT FROM p_credit_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'replayed',true);
 END IF;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task FOR SHARE;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN s.capability='VIDEO' THEN 'TEXT_VIDEO' WHEN p_task IN ('identity.photo','merchandise.photo') THEN 'EDIT_IMAGE' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 IF g.revision IS DISTINCT FROM p_policy_revision OR m.revision IS DISTINCT FROM p_media_revision OR t.estimated_idr IS DISTINCT FROM p_estimate THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
 SELECT coalesce(sum(x.estimated_idr),0),count(*) FILTER(WHERE x.actor_id=p_actor) INTO total,calls FROM (SELECT estimated_idr,actor_id FROM gasbola_private.ai_gateway_jobs WHERE budget_day=d UNION ALL SELECT estimated_idr,actor_id FROM gasbola_private.ai_media_jobs WHERE budget_day=d) x;
 SELECT coalesce(sum(estimated_idr),0) INTO media_total FROM gasbola_private.ai_media_jobs WHERE budget_day=d;
 IF total+t.estimated_idr>g.daily_budget_idr OR media_total+t.estimated_idr>m.daily_budget_idr OR calls>=g.user_daily_calls THEN RAISE EXCEPTION 'AI_BUDGET_LIMIT' USING ERRCODE='42501';END IF;
 INSERT INTO gasbola_private.ai_media_jobs(actor_id,session_id,request_id,club_id,task_id,skill_version,input_digest,capability,mode,model_id,resolution,policy_revision,media_revision,estimated_idr,credit_units,budget_day,state)
 VALUES(p_actor,p_session,p_request,p_club,p_task,s.version,p_digest,s.capability,t.mode,t.model_id,t.resolution,g.revision,m.revision,t.estimated_idr,p_credit_units,d,'RESERVED');
 RETURN jsonb_build_object('state','RESERVED','requestId',p_request,'replayed',false);
END $media_reserve$;
CREATE FUNCTION public.claim_ai_media_job(p_actor uuid,p_request uuid,p_digest text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_claim$
DECLARE g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton FOR SHARE;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND OR j.input_digest IS DISTINCT FROM p_digest OR NOT gasbola_private.ai_media_scope(j.actor_id,j.session_id,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF j.state<>'RESERVED' THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=j.task_id FOR SHARE;
 IF NOT FOUND OR NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled OR g.revision<>j.policy_revision OR m.revision<>j.media_revision OR j.budget_day<>(clock_timestamp() AT TIME ZONE 'UTC')::date OR j.created_at<clock_timestamp()-interval '5 minutes' OR t.mode<>j.mode OR t.model_id<>j.model_id OR t.resolution<>j.resolution OR t.estimated_idr<>j.estimated_idr THEN RAISE EXCEPTION 'AI_POLICY_CHANGED' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_media_jobs SET state='SUBMITTING',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'clubId',j.club_id,'requestId',j.request_id,'task',j.task_id,'version',j.skill_version,'inputDigest',j.input_digest,'mode',j.mode,'provider','AIPORT_MEDIA','model',j.model_id,'resolution',j.resolution);
END $media_claim$;
-- Only trusted worker can settle a receipt, claim an import, defer or commit verified metadata.
CREATE FUNCTION public.transition_ai_media_job(p_actor uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $media_transition$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE; next_state text; receipt text; extension text; digest text; path text; mime text; n integer; sess uuid; lease uuid;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>2048 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_action='RECEIPT' AND p_data ? 'providerJobId' AND p_data-'providerJobId'='{}'::jsonb AND j.state='SUBMITTING' THEN
  receipt:=p_data->>'providerJobId';IF receipt IS NULL OR receipt !~ '^job_[A-Za-z0-9_-]{4,120}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='PENDING',provider_job_id=receipt,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='PENDING';
 ELSIF p_action='UNKNOWN' AND p_data='{}'::jsonb AND j.state='SUBMITTING' THEN
  UPDATE gasbola_private.ai_media_jobs SET state='UNKNOWN',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='UNKNOWN';
 ELSIF p_action='IMPORT_CLAIM' AND p_data ?& ARRAY['sessionId','lease'] AND p_data-ARRAY['sessionId','lease']='{}'::jsonb THEN
  sess:=(p_data->>'sessionId')::uuid;lease:=(p_data->>'lease')::uuid;
  IF sess IS NULL OR lease IS NULL OR NOT gasbola_private.ai_media_scope(j.actor_id,sess,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF j.state NOT IN ('PENDING','PROCESSING') AND NOT(j.state='IMPORTING' AND j.import_expires_at<=clock_timestamp()) THEN RETURN jsonb_build_object('admitted',false,'state',j.state);END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='IMPORTING',import_lease=lease,import_session=sess,import_expires_at=clock_timestamp()+interval '5 minutes',updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
  RETURN jsonb_build_object('admitted',true,'actor',j.actor_id,'requestId',j.request_id,'providerJobId',j.provider_job_id,'capability',j.capability,'lease',lease);
 ELSIF p_action='IMPORT_DEFER' AND j.state='IMPORTING' AND p_data ?& ARRAY['state','lease'] AND p_data-ARRAY['state','lease']='{}'::jsonb AND p_data->>'state' IN ('PENDING','PROCESSING','PROVIDER_FAILED') THEN
  IF j.import_lease IS DISTINCT FROM (p_data->>'lease')::uuid OR j.import_expires_at<=clock_timestamp() OR NOT gasbola_private.ai_media_scope(j.actor_id,j.import_session,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  next_state:=p_data->>'state';UPDATE gasbola_private.ai_media_jobs SET state=next_state,import_lease=null,import_session=null,import_expires_at=null,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;
 ELSIF p_action='IMPORT_COMMIT' AND j.state='IMPORTING' AND p_data ?& ARRAY['path','digest','mime','bytes','lease'] AND p_data-ARRAY['path','digest','mime','bytes','lease']='{}'::jsonb THEN
  IF j.import_lease IS DISTINCT FROM (p_data->>'lease')::uuid OR j.import_expires_at<=clock_timestamp() OR NOT gasbola_private.ai_media_scope(j.actor_id,j.import_session,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  digest:=p_data->>'digest';path:=p_data->>'path';mime:=p_data->>'mime';
  IF digest IS NULL OR digest !~ '^[a-f0-9]{64}$' OR jsonb_typeof(p_data->'bytes') IS DISTINCT FROM 'number' OR (p_data->>'bytes') !~ '^[0-9]{1,7}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  n:=(p_data->>'bytes')::integer;extension:=CASE WHEN j.capability='IMAGE' AND mime='image/png' THEN 'png' WHEN j.capability='IMAGE' AND mime='image/jpeg' THEN 'jpg' WHEN j.capability='IMAGE' AND mime='image/webp' THEN 'webp' WHEN j.capability='VIDEO' AND mime='video/mp4' THEN 'mp4' END;
  IF extension IS NULL OR n NOT BETWEEN 12 AND 8388608 OR path IS DISTINCT FROM ('ai-private/'||p_actor::text||'/'||p_request::text||'/'||digest||'.'||extension) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
  UPDATE gasbola_private.ai_media_jobs SET state='IMPORTED',import_lease=null,import_session=null,import_expires_at=null,storage_path=path,asset_digest=digest,asset_mime=mime,asset_bytes=n,updated_at=clock_timestamp() WHERE actor_id=p_actor AND request_id=p_request;next_state:='IMPORTED';
 ELSE RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023';END IF;
 RETURN jsonb_build_object('state',next_state,'actualBillingVerified',false);
END $media_transition$;
REVOKE ALL ON FUNCTION gasbola_private.ai_media_scope(uuid,uuid,text,uuid),public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.claim_ai_media_job(uuid,uuid,text),public.transition_ai_media_job(uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_ai_media_job(uuid,uuid,uuid,text,uuid,text,bigint,bigint,integer,integer),public.claim_ai_media_job(uuid,uuid,text),public.transition_ai_media_job(uuid,uuid,text,jsonb) TO service_role;


-- User-facing read/quote boundary. Reference-dependent routes remain blocked.
CREATE FUNCTION gasbola_private.ai_media_quote(p_task text,p_club uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_quote$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; t gasbola_private.ai_media_task_policy%ROWTYPE; member_role text;
BEGIN
 IF p_task NOT IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video') OR NOT gasbola_private.ai_media_scope(actor,sess,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 IF NOT g.enabled OR g.provider_id IS DISTINCT FROM 'AIPORT_TEXT' OR NOT m.enabled THEN RAISE EXCEPTION 'AI_EXECUTION_DISABLED' USING ERRCODE='42501';END IF;
 SELECT * INTO t FROM gasbola_private.ai_media_task_policy WHERE task_id=p_task;
 IF NOT FOUND OR t.estimated_idr>g.estimated_idr_per_call OR t.mode IS DISTINCT FROM (CASE WHEN p_task='media.video' THEN 'TEXT_VIDEO' ELSE 'TEXT_IMAGE' END) THEN RAISE EXCEPTION 'AI_TASK_POLICY_REQUIRED' USING ERRCODE='42501';END IF;
 SELECT role INTO member_role FROM public.club_memberships WHERE club_id=p_club AND user_id=actor AND status='APPROVED';
 RETURN jsonb_build_object('contract','GASBOLA_MEDIA_QUOTE_V1','actor',actor,'sessionId',sess,'task',p_task,'clubId',p_club,'role',member_role,'policyRevision',g.revision,'mediaRevision',m.revision,'estimatedIdr',t.estimated_idr,'creditUnits',gasbola_private.ai_credit_quote_units(p_task),'model',t.model_id,'mode',t.mode,'resolution',t.resolution);
END $media_quote$;
CREATE FUNCTION public.quote_ai_media_job(p_task text,p_club uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $media_quote_public$ SELECT gasbola_private.ai_media_quote(p_task,p_club) $media_quote_public$;
-- Status is scoped to the current authenticated actor and club; the original session
-- is required for import claim in this first pilot. No storage path or provider job ID
-- is returned by this authenticated RPC.
CREATE FUNCTION gasbola_private.ai_media_status(p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_status$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND request_id=p_request;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','NOT_FOUND');END IF;
 IF NOT gasbola_private.ai_media_scope(actor,sess,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('state',j.state,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'estimatedIdr',j.estimated_idr,'canImport',(j.state IN ('PENDING','PROCESSING') OR (j.state='IMPORTING' AND j.import_expires_at<=clock_timestamp())),'assetReady',j.state='IMPORTED','reviewRequired',true,'actualBillingVerified',false);
END $media_status$;
CREATE FUNCTION public.get_ai_media_job(p_request uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $media_status_public$ SELECT gasbola_private.ai_media_status(p_request) $media_status_public$;
-- Only server, after user-scoped read, can obtain the immutable context required by the ledger bridge.
CREATE FUNCTION public.get_ai_media_worker_context(p_actor uuid,p_request uuid,p_session uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_context$
DECLARE j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 IF current_setting('role',true) IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=p_actor AND request_id=p_request;
 IF NOT FOUND OR NOT gasbola_private.ai_media_scope(j.actor_id,p_session,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('actor',j.actor_id,'requestId',j.request_id,'sessionId',p_session,'clubId',j.club_id,'task',j.task_id,'version',j.skill_version,'capability',j.capability,'inputDigest',j.input_digest,'mode',j.mode,'model',j.model_id,'resolution',j.resolution);
END $media_context$;
REVOKE ALL ON FUNCTION gasbola_private.ai_media_quote(text,uuid),public.quote_ai_media_job(text,uuid),gasbola_private.ai_media_status(uuid),public.get_ai_media_job(uuid),public.get_ai_media_worker_context(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_media_quote(text,uuid),public.quote_ai_media_job(text,uuid),gasbola_private.ai_media_status(uuid),public.get_ai_media_job(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_ai_media_worker_context(uuid,uuid,uuid) TO service_role;


CREATE FUNCTION gasbola_private.ai_media_asset(p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $asset_read$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND request_id=p_request AND state='IMPORTED';
 IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,sess,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('actor',actor,'requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'capability',j.capability,'path',j.storage_path,'digest',j.asset_digest,'mime',j.asset_mime,'bytes',j.asset_bytes);
END $asset_read$;
CREATE FUNCTION public.get_my_ai_media_asset(p_request uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $asset_public$ SELECT gasbola_private.ai_media_asset(p_request) $asset_public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_media_asset(uuid),public.get_my_ai_media_asset(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_media_asset(uuid),public.get_my_ai_media_asset(uuid) TO authenticated;


CREATE FUNCTION gasbola_private.ai_media_resume_scope(p_request uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $resume_scope$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; j gasbola_private.ai_media_jobs%ROWTYPE;
BEGIN
 SELECT * INTO j FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND request_id=p_request;
 IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,sess,j.task_id,j.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN jsonb_build_object('actor',actor,'requestId',j.request_id,'sessionId',sess);
END $resume_scope$;
CREATE FUNCTION public.get_ai_media_resume_scope(p_request uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $resume_public$ SELECT gasbola_private.ai_media_resume_scope(p_request) $resume_public$;
CREATE FUNCTION gasbola_private.ai_media_history(p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_history$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; jobs jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 20 OR NOT gasbola_private.ai_media_scope(actor,sess,p_task,p_club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('requestId',j.request_id,'task',j.task_id,'clubId',j.club_id,'state',j.state,'estimatedIdr',j.estimated_idr,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC),'[]'::jsonb) INTO jobs
 FROM (SELECT * FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND task_id=p_task AND club_id IS NOT DISTINCT FROM p_club ORDER BY created_at DESC,request_id DESC LIMIT p_limit) j;
 RETURN jsonb_build_object('jobs',jobs,'actualBillingVerified',false);
END $media_history$;
CREATE FUNCTION public.list_my_ai_media_jobs(p_task text,p_club uuid,p_limit integer) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $media_history_public$ SELECT gasbola_private.ai_media_history(p_task,p_club,p_limit) $media_history_public$;
CREATE INDEX ai_media_jobs_history_idx ON gasbola_private.ai_media_jobs(actor_id,task_id,club_id,created_at DESC,request_id DESC);
REVOKE ALL ON FUNCTION gasbola_private.ai_media_resume_scope(uuid),public.get_ai_media_resume_scope(uuid),gasbola_private.ai_media_history(text,uuid,integer),public.list_my_ai_media_jobs(text,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_media_resume_scope(uuid),public.get_ai_media_resume_scope(uuid),gasbola_private.ai_media_history(text,uuid,integer),public.list_my_ai_media_jobs(text,uuid,integer) TO authenticated;


CREATE FUNCTION gasbola_private.ai_media_control_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $media_control$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); g gasbola_private.ai_execution_policy%ROWTYPE; m gasbola_private.ai_media_policy%ROWTYPE; routes jsonb; text_total bigint; media_total bigint; text_calls bigint; media_calls bigint; unknown_calls bigint; day date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT * INTO m FROM gasbola_private.ai_media_policy WHERE singleton;
 SELECT coalesce(jsonb_agg(jsonb_build_object('task',s.task_id,'model',p.model_id,'resolution',p.resolution,'estimatedIdr',p.estimated_idr,'configurable',s.task_id IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video')) ORDER BY s.task_id),'[]'::jsonb) INTO routes FROM gasbola_private.ai_skill_catalog s LEFT JOIN gasbola_private.ai_media_task_policy p ON p.task_id=s.task_id WHERE s.capability IN ('IMAGE','VIDEO');
 SELECT coalesce(sum(estimated_idr),0),count(*),count(*) FILTER(WHERE status IN ('UNKNOWN','RUNNING','RESERVED')) INTO text_total,text_calls,unknown_calls FROM gasbola_private.ai_gateway_jobs WHERE budget_day=day;
 SELECT coalesce(sum(estimated_idr),0),count(*),unknown_calls+count(*) FILTER(WHERE state IN ('UNKNOWN','SUBMITTING','RESERVED','IMPORTING','PENDING','PROCESSING','PROVIDER_FAILED')) INTO media_total,media_calls,unknown_calls FROM gasbola_private.ai_media_jobs WHERE budget_day=day;
 RETURN jsonb_build_object('contract','GASBOLA_MEDIA_CONTROL_V1','actor',actor,'revision',g.revision,'globalEnabled',g.enabled,'provider',g.provider_id,'globalBudgetIdr',g.daily_budget_idr,'maxEstimatedIdr',g.estimated_idr_per_call,'mediaEnabled',m.enabled,'mediaBudgetIdr',m.daily_budget_idr,'routes',routes,'usage',jsonb_build_object('dayUtc',day,'textEstimatedIdr',text_total,'mediaEstimatedIdr',media_total,'textCalls',text_calls,'mediaCalls',media_calls,'unresolvedCalls',unknown_calls),'actualBillingVerified',false);
END $media_control$;
CREATE FUNCTION public.get_ai_media_control() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $media_control_public$ SELECT gasbola_private.ai_media_control_read() $media_control_public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_media_control_read(),public.get_ai_media_control() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_media_control_read(),public.get_ai_media_control() TO authenticated;


-- Operator-attested evidence only. No credits, release of budget, or provider invoice verification.
CREATE TABLE gasbola_private.ai_billing_evidence(
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 modality text NOT NULL CHECK(modality IN ('TEXT','MEDIA')),
 request_id uuid NOT NULL,
 provider_receipt text NOT NULL UNIQUE CHECK(provider_receipt ~ '^(chatcmpl_|job_)[A-Za-z0-9_-]{1,120}$'),
 statement_ref text NOT NULL UNIQUE CHECK(statement_ref ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$' AND statement_ref !~* '^(sk-|AIza|sb_|eyJ|aip_)'),
 amount_idr numeric(14,4) NOT NULL CHECK(amount_idr BETWEEN 0 AND 1000000000),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,modality,request_id)
);
ALTER TABLE gasbola_private.ai_billing_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_billing_evidence FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.ai_billing_read(p_day date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $billing_read$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); rows jsonb; today date:=(clock_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 IF p_day IS NULL OR p_day>today OR p_day<today-90 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('modality',j.modality,'requestId',j.request_id,'task',j.task_id,'state',j.state,'estimatedIdr',j.estimated_idr,'providerReceipt',j.receipt,'operatorAmountIdr',e.amount_idr::text,'statementRef',e.statement_ref) ORDER BY j.created_at DESC,j.request_id DESC,j.modality),'[]'::jsonb) INTO rows
 FROM (SELECT * FROM (
 SELECT 'TEXT'::text AS modality,request_id,task_id,status AS state,estimated_idr,CASE WHEN provider_id='AIPORT_TEXT' AND status='SUCCEEDED' AND output->'usageEvidence'->>'providerRequestId' ~ '^chatcmpl_[A-Za-z0-9_-]{1,120}$' THEN output->'usageEvidence'->>'providerRequestId' ELSE NULL END AS receipt,created_at FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND budget_day=p_day
 UNION ALL SELECT 'MEDIA',request_id,task_id,state,estimated_idr,provider_job_id,created_at FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND budget_day=p_day
 ) x ORDER BY created_at DESC,request_id DESC,modality LIMIT 40) j
 LEFT JOIN gasbola_private.ai_billing_evidence e ON e.actor_id=actor AND e.modality=j.modality AND e.request_id=j.request_id;
 RETURN jsonb_build_object('contract','GASBOLA_AI_BILLING_V1','actor',actor,'dayUtc',p_day,'jobs',rows,'actualBillingVerified',false);
END $billing_read$;
CREATE FUNCTION public.get_my_ai_billing_evidence(p_day date) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $billing_read_public$ SELECT gasbola_private.ai_billing_read(p_day) $billing_read_public$;
CREATE FUNCTION gasbola_private.ai_billing_record(p_modality text,p_job uuid,p_receipt text,p_statement text,p_amount text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $billing_record$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); receipt text; task text; club uuid; prior gasbola_private.ai_billing_evidence%ROWTYPE; amount numeric(14,4);
BEGIN
 IF p_modality IS NULL OR p_modality NOT IN ('TEXT','MEDIA') OR p_job IS NULL OR p_receipt IS NULL OR p_receipt !~ '^(chatcmpl_|job_)[A-Za-z0-9_-]{1,120}$' OR p_statement IS NULL OR p_statement !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,79}$' OR p_statement ~* '^(sk-|AIza|sb_|eyJ|aip_)' OR p_amount IS NULL OR p_amount !~ '^(0|[1-9][0-9]{0,9})(\.[0-9]{1,4})?$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 amount:=p_amount::numeric;
 IF amount>1000000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.platform_admins WHERE user_id=actor AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 IF p_modality='TEXT' THEN
  SELECT output->'usageEvidence'->>'providerRequestId',task_id,club_id INTO receipt,task,club FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_job AND provider_id='AIPORT_TEXT' AND status='SUCCEEDED' FOR UPDATE;
  IF NOT FOUND OR NOT gasbola_private.ai_gateway_scope(actor,task,club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 ELSE
  SELECT provider_job_id,task_id,club_id INTO receipt,task,club FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND request_id=p_job AND state IN ('IMPORTED','PROVIDER_FAILED') FOR UPDATE;
  IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,(auth.jwt()->>'session_id')::uuid,task,club) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 END IF;
 IF receipt IS NULL OR receipt IS DISTINCT FROM p_receipt THEN RAISE EXCEPTION 'AI_BILLING_RECEIPT_MISMATCH' USING ERRCODE='22023';END IF;
 SELECT * INTO prior FROM gasbola_private.ai_billing_evidence WHERE actor_id=actor AND modality=p_modality AND request_id=p_job;
 IF FOUND THEN
  IF prior.provider_receipt IS DISTINCT FROM receipt OR prior.statement_ref IS DISTINCT FROM p_statement OR prior.amount_idr IS DISTINCT FROM amount THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;
 ELSE
  INSERT INTO gasbola_private.ai_billing_evidence(actor_id,modality,request_id,provider_receipt,statement_ref,amount_idr) VALUES(actor,p_modality,p_job,receipt,p_statement,amount);
 END IF;
 RETURN jsonb_build_object('requestId',p_job,'modality',p_modality,'operatorRecorded',true,'amountIdr',amount::text,'actualBillingVerified',false);
END $billing_record$;
CREATE FUNCTION public.record_my_ai_billing_evidence(p_modality text,p_job uuid,p_receipt text,p_statement text,p_amount text) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $billing_record_public$ SELECT gasbola_private.ai_billing_record(p_modality,p_job,p_receipt,p_statement,p_amount) $billing_record_public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_billing_read(date),public.get_my_ai_billing_evidence(date),gasbola_private.ai_billing_record(text,uuid,text,text,text),public.record_my_ai_billing_evidence(text,uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_billing_read(date),public.get_my_ai_billing_evidence(date),gasbola_private.ai_billing_record(text,uuid,text,text,text),public.record_my_ai_billing_evidence(text,uuid,text,text,text) TO authenticated;


-- Noncash pilot credits only. No customer payments, cash balance, redemption or transfer.
CREATE TABLE gasbola_private.ai_credit_policy(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false
);
INSERT INTO gasbola_private.ai_credit_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_credit_price(
 task_id text PRIMARY KEY REFERENCES gasbola_private.ai_skill_catalog(task_id),
 units integer NOT NULL CHECK(units BETWEEN 1 AND 100000)
);
CREATE TABLE gasbola_private.ai_credit_account(
 actor_id uuid PRIMARY KEY REFERENCES auth.users(id),
 available bigint NOT NULL DEFAULT 0 CHECK(available BETWEEN 0 AND 1000000000),
 held bigint NOT NULL DEFAULT 0 CHECK(held BETWEEN 0 AND 1000000000),
 spent bigint NOT NULL DEFAULT 0 CHECK(spent BETWEEN 0 AND 1000000000)
);
CREATE TABLE gasbola_private.ai_credit_event(
 actor_id uuid NOT NULL REFERENCES gasbola_private.ai_credit_account(actor_id),
 modality text NOT NULL CHECK(modality IN ('PROMOTION','TEXT','MEDIA')),
 request_id uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('GRANT','HOLD','CAPTURE','RELEASE')),
 units integer NOT NULL CHECK(units BETWEEN 1 AND 100000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(actor_id,modality,request_id,kind),
 CHECK((modality='PROMOTION')=(kind='GRANT'))
);
CREATE UNIQUE INDEX ai_credit_one_settlement ON gasbola_private.ai_credit_event(actor_id,modality,request_id) WHERE kind IN ('CAPTURE','RELEASE');
ALTER TABLE gasbola_private.ai_credit_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_credit_price ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_credit_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_credit_event ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_credit_policy,gasbola_private.ai_credit_price,gasbola_private.ai_credit_account,gasbola_private.ai_credit_event FROM PUBLIC,anon,authenticated,service_role;
-- Private atomic journal. Caller is a trusted trigger or own-admin promotion RPC, never a browser.
CREATE FUNCTION gasbola_private.ai_credit_post(p_actor uuid,p_modality text,p_request uuid,p_kind text,p_units integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $credit_post$
DECLARE a gasbola_private.ai_credit_account%ROWTYPE; e gasbola_private.ai_credit_event%ROWTYPE; hold_units integer;
BEGIN
 IF p_actor IS NULL OR p_request IS NULL OR p_units IS NULL OR p_units NOT BETWEEN 1 AND 100000 OR p_kind IS NULL OR p_kind NOT IN ('GRANT','HOLD','CAPTURE','RELEASE') OR p_modality IS NULL OR p_modality NOT IN ('PROMOTION','TEXT','MEDIA') OR (p_modality='PROMOTION')<>(p_kind='GRANT') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 IF p_kind='GRANT' THEN INSERT INTO gasbola_private.ai_credit_account(actor_id) VALUES(p_actor) ON CONFLICT DO NOTHING;END IF;
 SELECT * INTO a FROM gasbola_private.ai_credit_account WHERE actor_id=p_actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'AI_CREDIT_INSUFFICIENT' USING ERRCODE='42501';END IF;
 SELECT * INTO e FROM gasbola_private.ai_credit_event WHERE actor_id=p_actor AND modality=p_modality AND request_id=p_request AND kind=p_kind;
 IF FOUND THEN
  IF e.units<>p_units THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023';END IF;RETURN;
 END IF;
 IF p_kind IN ('CAPTURE','RELEASE') THEN
  SELECT units INTO hold_units FROM gasbola_private.ai_credit_event WHERE actor_id=p_actor AND modality=p_modality AND request_id=p_request AND kind='HOLD';
  IF NOT FOUND OR hold_units<>p_units OR a.held<p_units OR EXISTS(SELECT 1 FROM gasbola_private.ai_credit_event WHERE actor_id=p_actor AND modality=p_modality AND request_id=p_request AND kind IN ('CAPTURE','RELEASE')) THEN RAISE EXCEPTION 'INVALID_STATE' USING ERRCODE='22023';END IF;
 END IF;
 IF p_kind='HOLD' AND a.available<p_units THEN RAISE EXCEPTION 'AI_CREDIT_INSUFFICIENT' USING ERRCODE='42501';END IF;
 UPDATE gasbola_private.ai_credit_account SET
 available=available+CASE WHEN p_kind IN ('GRANT','RELEASE') THEN p_units WHEN p_kind='HOLD' THEN -p_units ELSE 0 END,
 held=held+CASE WHEN p_kind='HOLD' THEN p_units WHEN p_kind IN ('CAPTURE','RELEASE') THEN -p_units ELSE 0 END,
 spent=spent+CASE WHEN p_kind='CAPTURE' THEN p_units ELSE 0 END
 WHERE actor_id=p_actor;
 INSERT INTO gasbola_private.ai_credit_event(actor_id,modality,request_id,kind,units) VALUES(p_actor,p_modality,p_request,p_kind,p_units);
END $credit_post$;

-- Quote is informational; the insert trigger independently enforces current price
-- under row locks and holds exactly the credit amount confirmed by the caller.
CREATE FUNCTION gasbola_private.ai_credit_quote_units(p_task text) RETURNS integer LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $credit_quote$
DECLARE is_enabled boolean; n integer;
BEGIN
 SELECT enabled INTO is_enabled FROM gasbola_private.ai_credit_policy WHERE singleton;
 IF is_enabled IS DISTINCT FROM true THEN RETURN 0;END IF;
 SELECT units INTO n FROM gasbola_private.ai_credit_price WHERE task_id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
 RETURN n;
END $credit_quote$;
REVOKE ALL ON FUNCTION gasbola_private.ai_credit_quote_units(text) FROM PUBLIC,anon,authenticated,service_role;

-- Same transaction as production reservation and settlement. Default off.
CREATE FUNCTION gasbola_private.ai_credit_job_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $credit_trigger$
DECLARE v_modality text:=CASE WHEN TG_TABLE_NAME='ai_gateway_jobs' THEN 'TEXT' ELSE 'MEDIA' END; job_state text; old_state text; price integer; policy_enabled boolean;
BEGIN
 IF TG_OP='INSERT' THEN
  SELECT enabled INTO policy_enabled FROM gasbola_private.ai_credit_policy WHERE singleton FOR SHARE;
  IF NOT policy_enabled THEN
   IF NEW.credit_units<>0 THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
   RETURN NEW;
  END IF;
  SELECT units INTO price FROM gasbola_private.ai_credit_price WHERE task_id=NEW.task_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'AI_CREDIT_PRICE_REQUIRED' USING ERRCODE='42501';END IF;
  IF NEW.credit_units IS DISTINCT FROM price THEN RAISE EXCEPTION 'AI_QUOTE_CHANGED' USING ERRCODE='40001';END IF;
  PERFORM gasbola_private.ai_credit_post(NEW.actor_id,v_modality,NEW.request_id,'HOLD',price);
 ELSE
  job_state:=CASE WHEN v_modality='TEXT' THEN to_jsonb(NEW)->>'status' ELSE to_jsonb(NEW)->>'state' END;
  old_state:=CASE WHEN v_modality='TEXT' THEN to_jsonb(OLD)->>'status' ELSE to_jsonb(OLD)->>'state' END;
  IF job_state IS NOT DISTINCT FROM old_state THEN RETURN NEW;END IF;
  SELECT units INTO price FROM gasbola_private.ai_credit_event WHERE actor_id=NEW.actor_id AND ai_credit_event.modality=v_modality AND request_id=NEW.request_id AND kind='HOLD';
  IF FOUND THEN
   IF job_state IN ('SUCCEEDED','IMPORTED') THEN PERFORM gasbola_private.ai_credit_post(NEW.actor_id,v_modality,NEW.request_id,'CAPTURE',price);
   ELSIF job_state IN ('PROVIDER_FAILED','CANCELLED') THEN PERFORM gasbola_private.ai_credit_post(NEW.actor_id,v_modality,NEW.request_id,'RELEASE',price);
   END IF;
  END IF;
 END IF;
 RETURN NEW;
END $credit_trigger$;
CREATE TRIGGER ai_credit_text_job AFTER INSERT OR UPDATE OF status ON gasbola_private.ai_gateway_jobs FOR EACH ROW EXECUTE FUNCTION gasbola_private.ai_credit_job_trigger();
CREATE TRIGGER ai_credit_media_job AFTER INSERT OR UPDATE OF state ON gasbola_private.ai_media_jobs FOR EACH ROW EXECUTE FUNCTION gasbola_private.ai_credit_job_trigger();
-- Own-admin read; draft price and bounded self-promotion use the audited control save. Activation remains offline.
CREATE FUNCTION gasbola_private.ai_credit_read() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $credit_read$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); a gasbola_private.ai_credit_account%ROWTYPE; e jsonb; enabled boolean; g gasbola_private.ai_execution_policy%ROWTYPE; prices jsonb;
BEGIN
 SELECT * INTO a FROM gasbola_private.ai_credit_account WHERE actor_id=actor;
 SELECT p.enabled INTO enabled FROM gasbola_private.ai_credit_policy p WHERE singleton;
 SELECT * INTO g FROM gasbola_private.ai_execution_policy WHERE singleton;
 SELECT coalesce(jsonb_agg(jsonb_build_object('task',s.task_id,'units',p.units) ORDER BY s.task_id),'[]'::jsonb) INTO prices FROM gasbola_private.ai_skill_catalog s LEFT JOIN gasbola_private.ai_credit_price p ON p.task_id=s.task_id WHERE s.execution_state='TEXT_PILOT_CANDIDATE' OR s.task_id IN ('identity.logo','identity.jersey','recruitment.poster','media.poster','media.video');
 SELECT coalesce(jsonb_agg(jsonb_build_object('modality',j.modality,'requestId',j.request_id,'kind',j.kind,'units',j.units,'createdAt',j.created_at) ORDER BY j.created_at DESC,j.request_id DESC,j.kind),'[]'::jsonb) INTO e FROM (SELECT * FROM gasbola_private.ai_credit_event WHERE actor_id=actor ORDER BY created_at DESC,request_id DESC,kind LIMIT 40) j;
 RETURN jsonb_build_object('contract','GASBOLA_PROMO_CREDIT_V1','actor',actor,'enabled',enabled,'available',coalesce(a.available,0),'held',coalesce(a.held,0),'spent',coalesce(a.spent,0),'events',e,'revision',g.revision,'globalEnabled',g.enabled,'prices',prices,'cashValue',false,'paymentsEnabled',false);
END $credit_read$;
CREATE FUNCTION public.get_my_ai_promo_credit() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $credit_public$ SELECT gasbola_private.ai_credit_read() $credit_public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_credit_post(uuid,text,uuid,text,integer),gasbola_private.ai_credit_job_trigger(),gasbola_private.ai_credit_read(),public.get_my_ai_promo_credit() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_credit_read(),public.get_my_ai_promo_credit() TO authenticated;


-- Explicit cancellation is only possible before worker admission.
-- Global lock ordering matches reserve/claim; a racing worker cannot dispatch
-- a cancelled job. Keep estimate reservations in daily budgets conservatively.
CREATE FUNCTION gasbola_private.ai_cancel_unclaimed(p_modality text,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $cancel$
DECLARE actor uuid:=gasbola_private.integration_admin_actor(); sess uuid:=(auth.jwt()->>'session_id')::uuid; t gasbola_private.ai_gateway_jobs%ROWTYPE; m gasbola_private.ai_media_jobs%ROWTYPE; v_state text;
BEGIN
 IF p_modality IS NULL OR p_modality NOT IN ('TEXT','MEDIA') OR p_request IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM gasbola_private.ai_execution_policy WHERE singleton FOR UPDATE;
 IF p_modality='TEXT' THEN
  SELECT * INTO t FROM gasbola_private.ai_gateway_jobs WHERE actor_id=actor AND request_id=p_request FOR UPDATE;
  IF NOT FOUND OR NOT gasbola_private.ai_gateway_scope(actor,t.task_id,t.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF t.status='RESERVED' THEN
   UPDATE gasbola_private.ai_gateway_jobs SET status='CANCELLED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=p_request;
   v_state:='CANCELLED';
  ELSE v_state:=t.status;END IF;
 ELSE
  SELECT * INTO m FROM gasbola_private.ai_media_jobs WHERE actor_id=actor AND request_id=p_request FOR UPDATE;
  IF NOT FOUND OR NOT gasbola_private.ai_media_scope(actor,sess,m.task_id,m.club_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
  IF m.state='RESERVED' THEN
   UPDATE gasbola_private.ai_media_jobs SET state='CANCELLED',updated_at=clock_timestamp() WHERE actor_id=actor AND request_id=p_request;
   v_state:='CANCELLED';
  ELSE v_state:=m.state;END IF;
 END IF;
 RETURN jsonb_build_object('requestId',p_request,'modality',p_modality,'state',v_state,'cancelled',v_state='CANCELLED','actualBillingVerified',false);
END $cancel$;
CREATE FUNCTION public.cancel_my_unclaimed_ai_job(p_modality text,p_request uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $cancel_public$ SELECT gasbola_private.ai_cancel_unclaimed(p_modality,p_request) $cancel_public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_cancel_unclaimed(text,uuid),public.cancel_my_unclaimed_ai_job(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_cancel_unclaimed(text,uuid),public.cancel_my_unclaimed_ai_job(text,uuid) TO authenticated;

-- Defense in depth: even future permissive storage policies cannot expose AI objects.
CREATE POLICY gasbola_ai_private_worker_only ON storage.objects AS RESTRICTIVE FOR ALL TO anon,authenticated USING (bucket_id IS DISTINCT FROM 'gasbola-ai-private') WITH CHECK (bucket_id IS DISTINCT FROM 'gasbola-ai-private');
COMMIT;
