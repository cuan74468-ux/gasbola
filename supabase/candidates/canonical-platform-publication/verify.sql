-- No mutations. Run before/after separately authorized activation.
SELECT (SELECT md5(prosrc) FROM pg_proc WHERE oid='gasbola_private.platform_content_save(text,uuid,uuid,bigint,text,text,text)'::regprocedure) AS cms_body_md5,
 (SELECT qual FROM pg_policies WHERE schemaname='public' AND tablename='platform_content_publications' AND policyname='platform_content_published_read') AS reader_policy,
 (SELECT count(*) FROM public.platform_content_publications) AS publication_count,
 (SELECT count(*) FROM gasbola_private.platform_content_drafts) AS draft_count,
 (SELECT count(*) FROM gasbola_private.platform_content_audit) AS audit_count,
 (SELECT relrowsecurity FROM pg_class WHERE oid='public.platform_content_publications'::regclass) AS rls,
 has_table_privilege('anon','public.platform_content_publications','INSERT,UPDATE,DELETE') AS anon_write,
 has_table_privilege('authenticated','public.platform_content_publications','INSERT,UPDATE,DELETE') AS auth_write;
