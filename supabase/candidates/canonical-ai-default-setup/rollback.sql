BEGIN;
DROP FUNCTION public.save_ai_default_setup(uuid);
ALTER TABLE gasbola_private.ai_task_policy DROP CONSTRAINT ai_task_launch_aiport_only;
ALTER TABLE gasbola_private.ai_execution_policy DROP CONSTRAINT ai_launch_aiport_only;
COMMIT;
