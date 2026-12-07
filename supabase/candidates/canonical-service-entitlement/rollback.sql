BEGIN;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.service_access_events) THEN RAISE EXCEPTION 'SERVICE_ACCESS_HISTORY_EXISTS';END IF;END $$;
DROP FUNCTION public.record_service_access(uuid,uuid,text,timestamptz,text);
DROP FUNCTION public.get_service_access();
DROP FUNCTION gasbola_private.service_access_record(uuid,uuid,text,timestamptz,text);
DROP FUNCTION gasbola_private.service_access_read();
DROP TABLE gasbola_private.service_access_events;
DROP FUNCTION gasbola_private.service_access_immutable();
COMMIT;
