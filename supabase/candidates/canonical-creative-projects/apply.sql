-- Candidate only. The private gasbola-creative bucket must be provisioned separately via Storage API.
-- No public publishing, paid AI, cross-account collaboration or data migration.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE gasbola_private.creative_projects(
 id uuid PRIMARY KEY,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 club_id uuid REFERENCES public.clubs(id) ON DELETE RESTRICT,
 title text NOT NULL CHECK(char_length(btrim(title)) BETWEEN 2 AND 80 AND char_length(title)<=80),
 revision integer NOT NULL CHECK(revision>0),
 document jsonb NOT NULL CHECK(jsonb_typeof(document)='object' AND octet_length(document::text)<=65536),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX creative_projects_owner_scope ON gasbola_private.creative_projects(actor_id,club_id,updated_at DESC);
CREATE TABLE gasbola_private.creative_assets(
 project_id uuid NOT NULL REFERENCES gasbola_private.creative_projects(id) ON DELETE RESTRICT,
 id uuid NOT NULL,
 retired boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(project_id,id)
);
ALTER TABLE gasbola_private.creative_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE gasbola_private.creative_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON gasbola_private.creative_projects,gasbola_private.creative_assets FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION gasbola_private.creative_actor(p_club uuid,p_write boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.workspace_read_actor();
BEGIN
 IF gasbola_private.migrated_demo_snapshot()->>'available'='true' THEN RAISE EXCEPTION 'DEMO_READ_ONLY' USING ERRCODE='42501';END IF;
 IF p_club IS NULL THEN RETURN a;END IF;
 IF p_write THEN
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED' FOR SHARE OF c,m;
 ELSE
  PERFORM 1 FROM public.clubs c JOIN public.club_memberships m ON m.club_id=c.id WHERE c.id=p_club AND c.workspace_kind='REGULAR' AND c.status='APPROVED' AND m.user_id=a AND m.role='OWNER' AND m.status='APPROVED';
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';END IF;
 RETURN a;
END $body$;
CREATE FUNCTION gasbola_private.creative_validate(p_doc jsonb,p_project uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE l jsonb; k text; w integer; h integer; a uuid; seen text[]:='{}'; images integer:=0; v numeric;
BEGIN
 IF jsonb_typeof(p_doc) IS DISTINCT FROM 'object' OR octet_length(p_doc::text)>65536 OR NOT(p_doc ?& ARRAY['version','width','height','ratio','background','demo','layers']) THEN RAISE EXCEPTION 'INVALID_PROJECT' USING ERRCODE='22023';END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_doc))<>7 OR p_doc->'version' IS DISTINCT FROM '1'::jsonb OR p_doc->'demo' IS DISTINCT FROM 'false'::jsonb OR jsonb_typeof(p_doc->'ratio') IS DISTINCT FROM 'string' OR jsonb_typeof(p_doc->'background') IS DISTINCT FROM 'string' OR p_doc->>'background' !~ '^#[0-9A-Fa-f]{6}$' OR jsonb_typeof(p_doc->'layers') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_PROJECT' USING ERRCODE='22023';END IF;
 CASE p_doc->>'ratio' WHEN '4:5' THEN w:=1080;h:=1350; WHEN '1:1' THEN w:=1080;h:=1080; WHEN '9:16' THEN w:=1080;h:=1920; WHEN '16:9' THEN w:=1920;h:=1080; ELSE RAISE EXCEPTION 'INVALID_RATIO' USING ERRCODE='22023';END CASE;
 IF p_doc->'width' IS DISTINCT FROM to_jsonb(w) OR p_doc->'height' IS DISTINCT FROM to_jsonb(h) OR jsonb_array_length(p_doc->'layers')>32 THEN RAISE EXCEPTION 'INVALID_DIMENSIONS' USING ERRCODE='22023';END IF;
 FOR l IN SELECT value FROM jsonb_array_elements(p_doc->'layers') LOOP
  IF jsonb_typeof(l) IS DISTINCT FROM 'object' OR NOT(l ?& ARRAY['id','type','name','x','y','w','h','rotation','opacity','visible','locked','color','text','font','weight','size','align','src']) THEN RAISE EXCEPTION 'INVALID_LAYER' USING ERRCODE='22023';END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(l))<>18 THEN RAISE EXCEPTION 'INVALID_LAYER' USING ERRCODE='22023';END IF;
  FOREACH k IN ARRAY ARRAY['id','type','name','color','text','font','align','src'] LOOP IF jsonb_typeof(l->k) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'INVALID_LAYER' USING ERRCODE='22023';END IF;END LOOP;
  IF l->>'id' !~ '^[A-Za-z0-9_-]{1,80}$' OR (l->>'id')=ANY(seen) OR l->>'type' NOT IN ('text','rect','ellipse','image') OR char_length(l->>'name') NOT BETWEEN 1 AND 80 OR char_length(l->>'text')>600 OR l->>'color' !~ '^#[0-9A-Fa-f]{6}$' OR l->>'font' NOT IN ('sport','editorial','mono') OR l->>'align' NOT IN ('left','center','right') OR jsonb_typeof(l->'visible') IS DISTINCT FROM 'boolean' OR jsonb_typeof(l->'locked') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_LAYER' USING ERRCODE='22023';END IF;
  seen:=array_append(seen,l->>'id');
  FOREACH k IN ARRAY ARRAY['x','y','w','h','rotation','opacity','weight','size'] LOOP
   IF jsonb_typeof(l->k) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_GEOMETRY' USING ERRCODE='22023';END IF;
   v:=(l->>k)::numeric;
   IF NOT (CASE k WHEN 'x' THEN v BETWEEN -w AND w*2 WHEN 'y' THEN v BETWEEN -h AND h*2 WHEN 'w' THEN v BETWEEN 10 AND w*2 WHEN 'h' THEN v BETWEEN 10 AND h*2 WHEN 'rotation' THEN v BETWEEN -180 AND 180 WHEN 'opacity' THEN v BETWEEN 0 AND 1 WHEN 'weight' THEN v IN (400,600,700,800,900) WHEN 'size' THEN v BETWEEN 12 AND 260 ELSE false END) THEN RAISE EXCEPTION 'INVALID_GEOMETRY' USING ERRCODE='22023';END IF;
  END LOOP;
  IF l->>'type'='image' THEN
   images:=images+1;
   IF images>12 OR l->>'src' !~ '^asset:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'INVALID_ASSET' USING ERRCODE='22023';END IF;
   a:=substring(l->>'src' from 7)::uuid;
   IF NOT EXISTS(SELECT 1 FROM gasbola_private.creative_assets ca JOIN storage.objects o ON o.bucket_id='gasbola-creative' AND o.name=ca.project_id::text||'/'||ca.id::text||'.png' WHERE ca.project_id=p_project AND ca.id=a AND NOT ca.retired AND o.metadata->>'mimetype'='image/png' AND CASE WHEN o.metadata->>'size' ~ '^[0-9]{1,7}$' THEN (o.metadata->>'size')::integer BETWEEN 1 AND 524288 ELSE false END) THEN RAISE EXCEPTION 'ASSET_NOT_READY' USING ERRCODE='22023';END IF;
  ELSIF l->>'src'<>'' THEN RAISE EXCEPTION 'INVALID_ASSET' USING ERRCODE='22023';END IF;
 END LOOP;
 RETURN p_doc;
END $body$;
CREATE FUNCTION gasbola_private.creative_object_allowed(p_name text,p_owner text,p_action text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE p gasbola_private.creative_projects%ROWTYPE; s gasbola_private.creative_assets%ROWTYPE; a uuid;
BEGIN
 IF p_name IS NULL OR p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$' OR p_action NOT IN ('READ','UPLOAD','DELETE') THEN RETURN false;END IF;
 SELECT * INTO p FROM gasbola_private.creative_projects WHERE id=split_part(p_name,'/',1)::uuid;
 IF NOT FOUND THEN RETURN false;END IF;
 a:=gasbola_private.creative_actor(p.club_id,p_action<>'READ');
 IF a<>p.actor_id OR p_owner IS DISTINCT FROM a::text THEN RETURN false;END IF;
 IF p_action<>'READ' THEN
  PERFORM 1 FROM gasbola_private.creative_projects WHERE id=p.id AND actor_id=a FOR UPDATE;
  IF NOT FOUND THEN RETURN false;END IF;
 END IF;
 SELECT * INTO s FROM gasbola_private.creative_assets WHERE project_id=p.id AND id=split_part(split_part(p_name,'/',2),'.',1)::uuid;
 IF NOT FOUND THEN RETURN false;END IF;
 RETURN CASE p_action WHEN 'READ' THEN true WHEN 'UPLOAD' THEN NOT s.retired WHEN 'DELETE' THEN s.retired ELSE false END;
EXCEPTION WHEN insufficient_privilege THEN RETURN false;
END $body$;
CREATE FUNCTION gasbola_private.creative_command(p_club uuid,p_project uuid,p_op text,p_revision integer,p_title text,p_doc jsonb,p_asset uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a uuid:=gasbola_private.creative_actor(p_club,p_op NOT IN ('LIST','GET')); r gasbola_private.creative_projects%ROWTYPE; s gasbola_private.creative_assets%ROWTYPE; out jsonb;
BEGIN
 IF p_op IS NULL OR p_op NOT IN ('LIST','GET','SAVE','DELETE','RESERVE','RETIRE','RELEASE') THEN RAISE EXCEPTION 'INVALID_OPERATION' USING ERRCODE='22023';END IF;
 IF p_op='LIST' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'revision',revision,'updatedAt',updated_at) ORDER BY updated_at DESC,id),'[]'::jsonb) INTO out FROM gasbola_private.creative_projects WHERE actor_id=a AND club_id IS NOT DISTINCT FROM p_club;
  RETURN jsonb_build_object('contract','GASBOLA_CREATIVE_PROJECT_V1','projects',out);
 END IF;
 IF p_project IS NULL THEN RAISE EXCEPTION 'INVALID_PROJECT' USING ERRCODE='22023';END IF;
 IF p_op='GET' THEN SELECT * INTO r FROM gasbola_private.creative_projects WHERE id=p_project AND actor_id=a AND club_id IS NOT DISTINCT FROM p_club;
 ELSE
  IF p_revision IS NULL OR p_revision<0 OR p_revision>=2147483647 THEN RAISE EXCEPTION 'INVALID_REVISION' USING ERRCODE='22023';END IF;
  -- Serialize quota and lifecycle changes; bounded pilot usage, no global lock for reads.
  PERFORM pg_advisory_xact_lock(hashtextextended('creative-project-global-v1',0));
  SELECT * INTO r FROM gasbola_private.creative_projects WHERE id=p_project AND actor_id=a AND club_id IS NOT DISTINCT FROM p_club FOR UPDATE;
 END IF;
 IF NOT FOUND THEN
  IF p_op<>'SAVE' OR p_revision<>0 THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501';END IF;
  IF EXISTS(SELECT 1 FROM gasbola_private.creative_projects WHERE id=p_project) THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='42501';END IF;
  IF (SELECT count(*) FROM gasbola_private.creative_projects WHERE actor_id=a)>=8 OR (SELECT count(*) FROM gasbola_private.creative_projects)>=256 THEN RAISE EXCEPTION 'PROJECT_QUOTA' USING ERRCODE='54000';END IF;
  IF p_title IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 2 AND 80 OR char_length(p_title)>80 THEN RAISE EXCEPTION 'INVALID_TITLE' USING ERRCODE='22023';END IF;
  INSERT INTO gasbola_private.creative_projects(id,actor_id,club_id,title,revision,document) VALUES(p_project,a,p_club,btrim(p_title),1,gasbola_private.creative_validate(p_doc,p_project)) RETURNING * INTO r;
 ELSIF p_op<>'GET' THEN
  IF r.revision<>p_revision THEN RAISE EXCEPTION 'STALE' USING ERRCODE='40001';END IF;
  CASE p_op
  WHEN 'SAVE' THEN
   IF p_title IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 2 AND 80 OR char_length(p_title)>80 THEN RAISE EXCEPTION 'INVALID_TITLE' USING ERRCODE='22023';END IF;
   UPDATE gasbola_private.creative_projects SET title=btrim(p_title),document=gasbola_private.creative_validate(p_doc,p_project),revision=revision+1,updated_at=clock_timestamp() WHERE id=p_project RETURNING * INTO r;
  WHEN 'DELETE' THEN
   IF EXISTS(SELECT 1 FROM gasbola_private.creative_assets WHERE project_id=p_project) THEN RAISE EXCEPTION 'ASSETS_REMAIN' USING ERRCODE='55000';END IF;
   DELETE FROM gasbola_private.creative_projects WHERE id=p_project;
   RETURN jsonb_build_object('contract','GASBOLA_CREATIVE_PROJECT_V1','id',p_project,'deleted',true);
  ELSE
   IF p_asset IS NULL THEN RAISE EXCEPTION 'INVALID_ASSET' USING ERRCODE='22023';END IF;
   SELECT * INTO s FROM gasbola_private.creative_assets WHERE project_id=p_project AND id=p_asset;
   IF p_op='RESERVE' THEN
    IF FOUND THEN RAISE EXCEPTION 'ASSET_EXISTS' USING ERRCODE='22023';END IF;
    IF (SELECT count(*) FROM gasbola_private.creative_assets WHERE project_id=p_project)>=8 OR (SELECT count(*) FROM gasbola_private.creative_assets ca JOIN gasbola_private.creative_projects cp ON cp.id=ca.project_id WHERE cp.actor_id=a)>=24 OR (SELECT count(*) FROM gasbola_private.creative_assets)>=256 THEN RAISE EXCEPTION 'ASSET_QUOTA' USING ERRCODE='54000';END IF;
    INSERT INTO gasbola_private.creative_assets(project_id,id) VALUES(p_project,p_asset);
   ELSIF NOT FOUND THEN RAISE EXCEPTION 'ASSET_NOT_FOUND' USING ERRCODE='42501';
   ELSIF p_op='RETIRE' THEN
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(r.document->'layers') l WHERE l->>'src'='asset:'||p_asset::text) THEN RAISE EXCEPTION 'ASSET_IN_USE' USING ERRCODE='55000';END IF;
    UPDATE gasbola_private.creative_assets SET retired=true WHERE project_id=p_project AND id=p_asset;
   ELSIF p_op='RELEASE' THEN
    IF NOT s.retired OR EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='gasbola-creative' AND name=p_project::text||'/'||p_asset::text||'.png') THEN RAISE EXCEPTION 'ASSET_NOT_REMOVED' USING ERRCODE='55000';END IF;
    DELETE FROM gasbola_private.creative_assets WHERE project_id=p_project AND id=p_asset;
   END IF;
   UPDATE gasbola_private.creative_projects SET revision=revision+1,updated_at=clock_timestamp() WHERE id=p_project RETURNING * INTO r;
  END CASE;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'retired',retired,'path',project_id::text||'/'||id::text||'.png') ORDER BY id),'[]'::jsonb) INTO out FROM gasbola_private.creative_assets WHERE project_id=p_project;
 RETURN jsonb_build_object('contract','GASBOLA_CREATIVE_PROJECT_V1','id',r.id,'clubId',r.club_id,'title',r.title,'revision',r.revision,'document',r.document,'assets',out,'publicationEnabled',false);
END $body$;
CREATE FUNCTION public.creative_project_command(p_club uuid,p_project uuid,p_op text,p_revision integer,p_title text,p_doc jsonb,p_asset uuid) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $body$ SELECT gasbola_private.creative_command(p_club,p_project,p_op,p_revision,p_title,p_doc,p_asset) $body$;
REVOKE ALL ON FUNCTION gasbola_private.creative_actor(uuid,boolean),gasbola_private.creative_validate(jsonb,uuid),gasbola_private.creative_object_allowed(text,text,text),gasbola_private.creative_command(uuid,uuid,text,integer,text,jsonb,uuid),public.creative_project_command(uuid,uuid,text,integer,text,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION gasbola_private.creative_object_allowed(text,text,text),gasbola_private.creative_command(uuid,uuid,text,integer,text,jsonb,uuid),public.creative_project_command(uuid,uuid,text,integer,text,jsonb,uuid) TO authenticated;
-- Defense in depth: deny anonymous access and mutation outside an allocated immutable asset slot.
CREATE POLICY gasbola_creative_anon_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon USING(bucket_id IS DISTINCT FROM 'gasbola-creative') WITH CHECK(bucket_id IS DISTINCT FROM 'gasbola-creative');
CREATE POLICY gasbola_creative_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated USING(bucket_id IS DISTINCT FROM 'gasbola-creative' OR gasbola_private.creative_object_allowed(name,owner_id,'READ'));
CREATE POLICY gasbola_creative_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(bucket_id IS DISTINCT FROM 'gasbola-creative' OR gasbola_private.creative_object_allowed(name,owner_id,'UPLOAD'));
CREATE POLICY gasbola_creative_update_guard ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING(bucket_id IS DISTINCT FROM 'gasbola-creative') WITH CHECK(bucket_id IS DISTINCT FROM 'gasbola-creative');
CREATE POLICY gasbola_creative_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING(bucket_id IS DISTINCT FROM 'gasbola-creative' OR gasbola_private.creative_object_allowed(name,owner_id,'DELETE'));
CREATE POLICY gasbola_creative_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='gasbola-creative' AND gasbola_private.creative_object_allowed(name,owner_id,'READ'));
CREATE POLICY gasbola_creative_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='gasbola-creative' AND gasbola_private.creative_object_allowed(name,owner_id,'UPLOAD'));
CREATE POLICY gasbola_creative_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='gasbola-creative' AND gasbola_private.creative_object_allowed(name,owner_id,'DELETE'));
COMMIT;
