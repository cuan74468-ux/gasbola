BEGIN;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.identity_media_slots) THEN RAISE EXCEPTION 'IDENTITY_MEDIA_DATA_EXISTS';END IF;END $$;
DROP FUNCTION public.save_identity_media(text,uuid,integer,text);
DROP FUNCTION public.get_identity_media(text,uuid);
DROP FUNCTION gasbola_private.identity_media_write(text,uuid,integer,text);
DROP FUNCTION gasbola_private.identity_media_read(text,uuid);
DROP FUNCTION gasbola_private.identity_media_subject(text,uuid,boolean);
DROP TABLE gasbola_private.identity_media_slots;
COMMIT;
