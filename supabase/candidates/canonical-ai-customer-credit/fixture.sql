-- Isolated CI only. Caller either wraps in a rollback or uses a disposable clone.
INSERT INTO auth.users(id,aud,role,email,is_anonymous)
 SELECT ('19600000-0000-4000-8000-00000000000'||n)::uuid,'authenticated','authenticated',
        'credit-'||n||'@example.invalid',n=4 FROM generate_series(1,5) n;
INSERT INTO auth.sessions(id,user_id,not_after)
 SELECT ('29600000-0000-4000-8000-00000000000'||n)::uuid,
        ('19600000-0000-4000-8000-00000000000'||CASE WHEN n=6 THEN 1 ELSE n END)::uuid,
        clock_timestamp()+CASE WHEN n=6 THEN interval '-1 hour' ELSE interval '1 hour' END
 FROM generate_series(1,6) n;
INSERT INTO public.profiles(user_id,display_name)
 SELECT ('19600000-0000-4000-8000-00000000000'||n)::uuid,'Kredit Uji '||n FROM generate_series(1,5) n;
INSERT INTO gasbola_private.platform_admins(user_id,active)
 VALUES ('19600000-0000-4000-8000-000000000001',true),('19600000-0000-4000-8000-000000000003',true);
