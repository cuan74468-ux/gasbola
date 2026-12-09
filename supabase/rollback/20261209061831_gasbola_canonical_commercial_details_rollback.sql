-- Refuse destructive rollback once real commercial detail records exist; use an additive correction/export.
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK TABLE gasbola_private.club_business_drafts IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.club_business_drafts WHERE commercial_revision<>0 OR commercial_details<>'{}'::jsonb) THEN RAISE EXCEPTION 'COMMERCIAL_DATA_EXISTS_ROLLBACK_REFUSED';END IF;END $$;
DROP FUNCTION public.save_club_commercial_details(uuid,integer,integer,text,jsonb),public.get_club_commercial_details(uuid);
DROP FUNCTION gasbola_private.commercial_details_write(uuid,integer,integer,text,jsonb),gasbola_private.commercial_details_read(uuid),gasbola_private.validate_commercial_details(text,jsonb);
ALTER TABLE gasbola_private.club_business_drafts DROP COLUMN commercial_details,DROP COLUMN commercial_revision;
COMMIT;
