-- Candidate foundation only: no execution or credit mutations exposed.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.ai_user_access_policy (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT false
);
INSERT INTO gasbola_private.ai_user_access_policy DEFAULT VALUES;
CREATE TABLE gasbola_private.ai_user_entitlement (
 actor_id uuid NOT NULL REFERENCES auth.users(id),
 task_id text NOT NULL REFERENCES gasbola_private.ai_skill_catalog(task_id),
 enabled boolean NOT NULL DEFAULT false,
 PRIMARY KEY(actor_id,task_id)
);
ALTER TABLE gasbola_private.ai_user_access_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.ai_user_entitlement ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.ai_user_access_policy,gasbola_private.ai_user_entitlement FROM PUBLIC,anon,authenticated,service_role;
-- No public grant/edit endpoint. The authenticated read is self-scoped, not an admission token.
CREATE FUNCTION gasbola_private.ai_user_entitlement_read(p_task text,p_club uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $ent$
DECLARE actor uuid:=auth.uid(); sess uuid; skill gasbola_private.ai_skill_catalog%ROWTYPE; eligible boolean:=false; enabled boolean:=false; entitled boolean:=false; credit_enabled boolean:=false; price integer; account gasbola_private.ai_credit_account%ROWTYPE;
BEGIN
 IF actor IS NULL OR current_setting('role',true) IS DISTINCT FROM 'authenticated' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 BEGIN sess:=(auth.jwt()->>'session_id')::uuid; EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END;
 IF sess IS NULL OR NOT EXISTS(SELECT 1 FROM auth.sessions z JOIN auth.users u ON u.id=z.user_id WHERE z.id=sess AND z.user_id=actor AND NOT coalesce(u.is_anonymous,false) AND (z.not_after IS NULL OR z.not_after>clock_timestamp()))
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=actor)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 -- Limit this initial candidate to dedicated existing USER_BRIEF text and concept-media adapters.
 IF p_task IS NULL OR p_task NOT IN ('identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan','identity.logo','media.video')
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT * INTO skill FROM gasbola_private.ai_skill_catalog WHERE task_id=p_task;
 IF NOT FOUND OR (skill.capability='TEXT' AND (skill.context_mode<>'USER_BRIEF' OR skill.execution_state<>'TEXT_PILOT_CANDIDATE')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 eligible:=CASE WHEN skill.scope='SELF' THEN p_club IS NULL
 WHEN skill.scope IN ('OWNER','CLUB') THEN EXISTS(SELECT 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.status='APPROVED' AND c.workspace_kind='REGULAR' AND m.user_id=actor AND m.status='APPROVED' AND (m.role='OWNER' OR (skill.scope='CLUB' AND m.role='MATCH_ADMIN')))
 ELSE false END;
 IF NOT eligible THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 SELECT p.enabled INTO enabled FROM gasbola_private.ai_user_access_policy p WHERE singleton;
 SELECT EXISTS(SELECT 1 FROM gasbola_private.ai_user_entitlement e WHERE e.actor_id=actor AND e.task_id=p_task AND e.enabled) INTO entitled;
 SELECT p.enabled INTO credit_enabled FROM gasbola_private.ai_credit_policy p WHERE singleton;
 SELECT units INTO price FROM gasbola_private.ai_credit_price WHERE task_id=p_task;
 SELECT * INTO account FROM gasbola_private.ai_credit_account WHERE actor_id=actor;
 RETURN jsonb_build_object('contract','GASBOLA_AI_USER_ENTITLEMENT_V1','actor',actor,'task',p_task,'clubId',p_club,'scopeEligible',true,'policyEnabled',coalesce(enabled,false),'entitled',entitled,'creditEnabled',coalesce(credit_enabled,false),'creditUnits',price,'available',coalesce(account.available,0),'held',coalesce(account.held,0),'spent',coalesce(account.spent,0),'sufficientCredit',coalesce(credit_enabled,false) AND price IS NOT NULL AND coalesce(account.available,0)>=coalesce(price,1),'executionEnabled',false,'paymentsEnabled',false,'cashValue',false);
END $ent$;
CREATE FUNCTION public.get_my_ai_service_entitlement(p_task text,p_club uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $public$ SELECT gasbola_private.ai_user_entitlement_read(p_task,p_club) $public$;
REVOKE ALL ON FUNCTION gasbola_private.ai_user_entitlement_read(text,uuid),public.get_my_ai_service_entitlement(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.ai_user_entitlement_read(text,uuid),public.get_my_ai_service_entitlement(text,uuid) TO authenticated;
COMMIT;
