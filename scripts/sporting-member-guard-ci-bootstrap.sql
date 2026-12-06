-- NEW | CI-only platform compatibility fixture for plain PostgreSQL 16.
-- Actual GASBOLA tables, RLS, triggers and RPCs are created by repository migrations.
-- This is NOT the Supabase Auth or Storage server implementation.
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY,aud text,role text,email text,email_confirmed_at timestamptz,is_anonymous boolean NOT NULL DEFAULT false);
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES auth.users(id),not_after timestamptz);
CREATE TABLE auth.identities(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),provider_id text NOT NULL,user_id uuid NOT NULL REFERENCES auth.users(id),identity_data jsonb NOT NULL,provider text NOT NULL,UNIQUE(provider_id,provider));
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
GRANT USAGE ON SCHEMA auth,storage TO anon,authenticated,service_role;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean DEFAULT false,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets(id),name text,owner_id text,metadata jsonb,archived_at timestamptz,is_delete_marker boolean NOT NULL DEFAULT false,UNIQUE(bucket_id,name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon;
GRANT SELECT ON storage.buckets TO authenticated,anon;
-- Existing project function is a prerequisite of migration 20261204125944.
-- The migrations explicitly enable RLS themselves; no synthetic event trigger.
CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;
