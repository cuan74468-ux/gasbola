BEGIN;
SET LOCAL lock_timeout='5s';
DO $guard$ BEGIN IF EXISTS(SELECT 1 FROM gasbola_private.club_gallery_assets) THEN RAISE EXCEPTION 'GALLERY_HISTORY_EXISTS_DISABLE_ACCESS_INSTEAD'; END IF; END $guard$;
DROP TRIGGER zz_gallery_withdraw ON public.clubs;
DROP FUNCTION public.get_public_club_profile(uuid);
DROP FUNCTION public.public_club_gallery(uuid),gasbola_private.public_club_gallery(uuid),public.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.club_gallery(uuid,text,uuid,integer,text,text),gasbola_private.gallery_withdraw();
DROP TABLE gasbola_private.club_gallery_assets;
COMMIT;
