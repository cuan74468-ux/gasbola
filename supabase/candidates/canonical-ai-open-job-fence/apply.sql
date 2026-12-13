-- Candidate only. PostgreSQL 15+ NULLS NOT DISTINCT; CI runs PostgreSQL 16.
-- Preserve all existing jobs, billing events, grants, RLS and RPCs. No policy enable.
BEGIN;
SET LOCAL lock_timeout='5s';
-- Lock both ledgers in fixed order; preflight and index creation share one transaction.
LOCK TABLE gasbola_private.ai_gateway_jobs, gasbola_private.ai_media_jobs IN SHARE MODE;
DO $preflight$ BEGIN
 IF EXISTS(SELECT 1 FROM gasbola_private.ai_gateway_jobs WHERE status IN ('RESERVED','RUNNING','UNKNOWN') GROUP BY actor_id,task_id,club_id HAVING count(*)>1)
 OR EXISTS(SELECT 1 FROM gasbola_private.ai_media_jobs WHERE state IN ('RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING') GROUP BY actor_id,task_id,club_id HAVING count(*)>1)
 THEN RAISE EXCEPTION 'AI_OPEN_JOB_FENCE_EXISTING_CONFLICT' USING ERRCODE='23505';END IF;
END $preflight$;
CREATE UNIQUE INDEX ai_text_one_open_scope_idx ON gasbola_private.ai_gateway_jobs(actor_id,task_id,club_id) NULLS NOT DISTINCT
 WHERE status IN ('RESERVED','RUNNING','UNKNOWN');
CREATE UNIQUE INDEX ai_media_one_open_scope_idx ON gasbola_private.ai_media_jobs(actor_id,task_id,club_id) NULLS NOT DISTINCT
 WHERE state IN ('RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING');
COMMIT;
