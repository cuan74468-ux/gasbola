-- Disable endpoint and preserve all records for recovery; no destructive data removal.
BEGIN;
DROP FUNCTION public.save_platform_content(text,uuid,uuid,bigint,text,text,text);
DROP FUNCTION public.get_platform_control(text,integer,integer);
DROP FUNCTION gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text);
DROP FUNCTION gasbola_private.platform_control_read(text,integer,integer);
COMMIT;
