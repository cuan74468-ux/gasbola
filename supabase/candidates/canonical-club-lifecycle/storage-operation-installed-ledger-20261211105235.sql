BEGIN;
SET LOCAL lock_timeout='5s';
-- Activation candidate only; do not include in default-off install.
DO $guard$ BEGIN
 IF to_regprocedure('storage.allow_any_operation(text[])') IS NULL OR to_regprocedure('storage.operation()') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'STORAGE_OPERATION_HELPER_REQUIRED'; END IF;
END $guard$;
CREATE POLICY gasbola_lifecycle_storage_operation_select ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated,anon USING ((bucket_id NOT IN ('gasbola-media','gasbola-creative','gasbola-payment-proofs','gasbola-ai-private') OR storage.allow_any_operation(ARRAY['object.list','object.list_v2','object.get_authenticated','object.get_authenticated_info','object.head_authenticated_info','object.upload','object.upload_update','object.delete','object.delete_many']::text[])));
CREATE POLICY gasbola_lifecycle_storage_operation_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated,anon WITH CHECK ((bucket_id NOT IN ('gasbola-media','gasbola-creative','gasbola-payment-proofs','gasbola-ai-private') OR storage.allow_any_operation(ARRAY['object.upload','object.upload_update']::text[])));
CREATE POLICY gasbola_lifecycle_storage_operation_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated,anon USING ((bucket_id NOT IN ('gasbola-media','gasbola-creative','gasbola-payment-proofs','gasbola-ai-private') OR storage.allow_any_operation(ARRAY['object.upload','object.upload_update']::text[]))) WITH CHECK ((bucket_id NOT IN ('gasbola-media','gasbola-creative','gasbola-payment-proofs','gasbola-ai-private') OR storage.allow_any_operation(ARRAY['object.upload','object.upload_update']::text[])));
CREATE POLICY gasbola_lifecycle_storage_operation_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated,anon USING ((bucket_id NOT IN ('gasbola-media','gasbola-creative','gasbola-payment-proofs','gasbola-ai-private') OR storage.allow_any_operation(ARRAY['object.delete','object.delete_many']::text[])));
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM storage.objects)<>14 OR (SELECT md5(coalesce(string_agg(concat_ws('|',id::text,name,version,coalesce(metadata->>'size',''),coalesce(metadata->>'eTag','')), E'\n' order by name,id),'')) FROM storage.objects WHERE bucket_id='gasbola-media')<>'8f389f53d65dafb25e77719fafa1f61f' OR EXISTS(SELECT 1 FROM storage.buckets WHERE public) OR (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname LIKE 'gasbola_lifecycle_storage_operation_%' AND permissive='RESTRICTIVE')<>4 THEN RAISE EXCEPTION 'STORAGE_OPERATION_POSTCHECK_FAILED'; END IF;
END $baseline$;
COMMIT;
