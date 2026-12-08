BEGIN;

DO $$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.service_access_events) THEN RAISE EXCEPTION 'SERVICE_ACCESS_HISTORY_EXISTS';END IF;END $$;
DROP FUNCTION public.record_service_access(uuid,uuid,text,timestamptz,text);
DROP FUNCTION public.get_service_access();
DROP FUNCTION gasbola_private.service_access_record(uuid,uuid,text,timestamptz,text);
DROP FUNCTION gasbola_private.service_access_read();
DROP TABLE gasbola_private.service_access_events;
DROP FUNCTION gasbola_private.service_access_immutable();

-- Disable endpoint and preserve all records for recovery; no destructive data removal.

-- Close public projection immediately; preserve snapshots and private audit for recovery.
REVOKE SELECT ON public.platform_content_publications FROM anon,authenticated;
DROP POLICY platform_content_published_read ON public.platform_content_publications;
DROP FUNCTION public.save_platform_content(text,uuid,uuid,bigint,text,text,text);
DROP FUNCTION public.get_platform_control(text,integer,integer);
DROP FUNCTION gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text);
DROP FUNCTION gasbola_private.platform_control_read(text,integer,integer);

COMMIT;
