BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.squad_logo_slots IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.squad_logo_slots) THEN RAISE EXCEPTION 'SQUAD_LOGO_DATA_EXISTS';END IF;END $$;
DROP FUNCTION public.save_squad_logo(text,uuid,text,integer,text),public.get_squad_logo(text,uuid,text),gasbola_private.squad_logo_write(text,uuid,text,integer,text),gasbola_private.squad_logo_read(text,uuid,text),gasbola_private.squad_logo_target(text,uuid,text,boolean);
DROP TABLE gasbola_private.squad_logo_slots;
COMMIT;
