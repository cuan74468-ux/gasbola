-- Read-only: aggregate conflict counts; never expose account IDs or job output.
SELECT 'TEXT' AS modality, count(*) AS conflicting_scopes
FROM (SELECT actor_id,task_id,club_id FROM gasbola_private.ai_gateway_jobs
 WHERE status IN ('RESERVED','RUNNING','UNKNOWN') GROUP BY actor_id,task_id,club_id HAVING count(*)>1) q
UNION ALL
SELECT 'MEDIA',count(*) FROM (SELECT actor_id,task_id,club_id FROM gasbola_private.ai_media_jobs
 WHERE state IN ('RESERVED','SUBMITTING','UNKNOWN','PENDING','PROCESSING','IMPORTING') GROUP BY actor_id,task_id,club_id HAVING count(*)>1) q;
