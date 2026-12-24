-- Recipes keep one id for life, so editing or deleting a recipe never makes a planned meal
-- point to another dish. The code deployed before this migration keeps working: it still reads
-- imported_recipes, which stays an exact copy (same ids) for one release.

-- 1. Accounts own their data: deleting an account deletes its rows. NOT VALID skips old rows
-- whose account is already gone; the constraint is validated only when there are none.
ALTER TABLE public.recipe_pdf_imports ADD CONSTRAINT recipe_pdf_imports_owner_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.imported_recipes ADD CONSTRAINT imported_recipes_owner_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.recipe_photo_jobs ADD CONSTRAINT recipe_photo_jobs_owner_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.daily_journals ADD CONSTRAINT daily_journals_owner_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
DO $$
DECLARE v_table text; v_orphans boolean;
BEGIN
 FOREACH v_table IN ARRAY ARRAY['recipe_pdf_imports','imported_recipes','recipe_photo_jobs','daily_journals'] LOOP
  EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I t WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.owner_id))', v_table) INTO v_orphans;
  IF v_orphans THEN RAISE WARNING 'public.% has rows without an account; its owner constraint stays unvalidated', v_table;
  ELSE EXECUTE format('ALTER TABLE public.%I VALIDATE CONSTRAINT %I', v_table, v_table || '_owner_fkey');
  END IF;
 END LOOP;
END; $$;

-- 2. Every recipe inside an import gets an id. Approved recipes reuse the id that meal plans
-- already refer to ("pdf:<id>").
DROP TRIGGER sync_approved_recipe_collection ON public.recipe_pdf_imports;
UPDATE public.recipe_pdf_imports i SET result = jsonb_set(i.result, '{recipes}', (
 SELECT jsonb_agg(e.value || jsonb_build_object('id', coalesce(r.id, gen_random_uuid())) ORDER BY e.ordinality)
 FROM jsonb_array_elements(i.result->'recipes') WITH ORDINALITY AS e(value, ordinality)
 LEFT JOIN public.imported_recipes r ON r.import_id = i.id AND r.recipe_index = e.ordinality - 1
)) WHERE jsonb_typeof(i.result->'recipes') = 'array' AND jsonb_array_length(i.result->'recipes') > 0;

-- What the AI first read, before any edit. Unknown (NULL) for imports made before this migration.
ALTER TABLE public.recipe_pdf_imports ADD COLUMN original_result jsonb;

CREATE FUNCTION public.prepare_import_result() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
 v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 v_old jsonb := '[]'::jsonb;
 v_new jsonb := NEW.result->'recipes';
 v_out jsonb := '[]'::jsonb;
 v_used text[];
 v_entry jsonb;
 v_id text;
 v_index integer := 0;
BEGIN
 IF TG_OP = 'UPDATE' AND pg_catalog.jsonb_typeof(OLD.result->'recipes') = 'array' THEN v_old := OLD.result->'recipes'; END IF;
 IF pg_catalog.jsonb_typeof(v_new) = 'array' THEN
  SELECT coalesce(pg_catalog.array_agg(e->>'id'), '{}') INTO v_used FROM pg_catalog.jsonb_array_elements(v_new) e WHERE e->>'id' ~ v_uuid;
  FOR v_entry IN SELECT e FROM pg_catalog.jsonb_array_elements(v_new) e LOOP
   v_id := v_entry->>'id';
   IF v_id IS NULL OR v_id !~ v_uuid THEN
    -- Older app versions send no ids. Same number of recipes: an edit, so match by position.
    -- Otherwise something was removed, so match by name.
    v_id := NULL;
    IF pg_catalog.jsonb_array_length(v_new) = pg_catalog.jsonb_array_length(v_old) THEN
     v_id := v_old->v_index->>'id';
    ELSE
     SELECT o->>'id' INTO v_id FROM pg_catalog.jsonb_array_elements(v_old) WITH ORDINALITY AS t(o, n)
      WHERE o->>'name' = v_entry->>'name' AND NOT (o->>'id' = ANY (v_used)) ORDER BY n LIMIT 1;
    END IF;
    IF v_id IS NULL OR v_id = ANY (v_used) THEN v_id := pg_catalog.gen_random_uuid()::text; END IF;
    v_used := v_used || v_id;
   END IF;
   v_out := v_out || pg_catalog.jsonb_build_array(v_entry || pg_catalog.jsonb_build_object('id', v_id));
   v_index := v_index + 1;
  END LOOP;
  NEW.result := pg_catalog.jsonb_set(NEW.result, '{recipes}', v_out);
 END IF;
 -- The first reading is written once and never changed.
 IF TG_OP = 'INSERT' OR OLD.result IS NULL THEN NEW.original_result := NEW.result;
 ELSE NEW.original_result := OLD.original_result;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.prepare_import_result() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_import_result() TO authenticated, service_role;
CREATE TRIGGER prepare_import_result BEFORE INSERT OR UPDATE ON public.recipe_pdf_imports FOR EACH ROW EXECUTE FUNCTION public.prepare_import_result();

-- 3. One table for every recipe a person owns, whatever its source.
CREATE TABLE public.recipes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 source text NOT NULL CHECK (source IN ('dietitian','manual','ai')),
 import_id uuid REFERENCES public.recipe_pdf_imports(id) ON DELETE CASCADE,
 position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
 content jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((source = 'dietitian') = (import_id IS NOT NULL))
);
CREATE INDEX recipes_owner_idx ON public.recipes (owner_id, created_at DESC);
CREATE INDEX recipes_import_idx ON public.recipes (import_id);
REVOKE ALL ON public.recipes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipes TO authenticated;
GRANT ALL ON public.recipes TO service_role;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY recipes_read ON public.recipes FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY recipes_insert ON public.recipes FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()) AND (import_id IS NULL OR EXISTS (SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id = import_id AND i.owner_id = (SELECT auth.uid()) AND i.status = 'saved')));
CREATE POLICY recipes_update ON public.recipes FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()) AND (import_id IS NULL OR EXISTS (SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id = import_id AND i.owner_id = (SELECT auth.uid()) AND i.status = 'saved')));
CREATE POLICY recipes_delete ON public.recipes FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

INSERT INTO public.recipes (id, owner_id, source, import_id, position, content, created_at, updated_at)
SELECT r.id, r.owner_id, 'dietitian', r.import_id, r.recipe_index, r.recipe, r.created_at, r.created_at
FROM public.imported_recipes r WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.owner_id);

-- Stop, and roll everything back, unless each recipe was copied with the same id and content.
DO $$ BEGIN
 IF EXISTS (
  SELECT 1 FROM public.imported_recipes r JOIN auth.users u ON u.id = r.owner_id
  LEFT JOIN public.recipes n ON n.id = r.id AND n.owner_id = r.owner_id AND n.import_id = r.import_id AND n.content = r.recipe
  WHERE n.id IS NULL
 ) THEN RAISE EXCEPTION 'recipes were not copied completely'; END IF;
END; $$;

-- 4. Saving an approved import updates its recipes by id.
CREATE OR REPLACE FUNCTION public.sync_approved_recipe_collection() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_count integer;
BEGIN
 IF NEW.status = 'saved' AND pg_catalog.jsonb_typeof(NEW.result->'recipes') = 'array' THEN
  DELETE FROM public.recipes r WHERE r.import_id = NEW.id
   AND NOT EXISTS (SELECT 1 FROM pg_catalog.jsonb_array_elements(NEW.result->'recipes') e WHERE e->>'id' = r.id::text);
  INSERT INTO public.recipes AS r (id, owner_id, source, import_id, position, content)
  SELECT (e.value->>'id')::uuid, NEW.owner_id, 'dietitian', NEW.id, (e.ordinality - 1)::integer, e.value - 'id'
  FROM pg_catalog.jsonb_array_elements(NEW.result->'recipes') WITH ORDINALITY AS e(value, ordinality)
  ON CONFLICT (id) DO UPDATE SET position = EXCLUDED.position, content = EXCLUDED.content, updated_at = pg_catalog.now()
  WHERE r.import_id = NEW.id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> pg_catalog.jsonb_array_length(NEW.result->'recipes') THEN RAISE EXCEPTION 'recipe id belongs to another import'; END IF;
  -- The copy that the previous release reads.
  DELETE FROM public.imported_recipes WHERE import_id = NEW.id;
  INSERT INTO public.imported_recipes (id, owner_id, import_id, recipe_index, recipe, created_at)
  SELECT id, owner_id, import_id, position, content, created_at FROM public.recipes WHERE import_id = NEW.id;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER sync_approved_recipe_collection AFTER UPDATE OF status, result ON public.recipe_pdf_imports FOR EACH ROW EXECUTE FUNCTION public.sync_approved_recipe_collection();

-- 5. Deleting photos and accounts.
CREATE POLICY recipe_photo_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'recipe-photos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- Deletes the caller's own account; every table above follows by cascade. Files must be removed
-- through the Storage API first, so this refuses to leave private photos behind.
CREATE FUNCTION public.delete_account() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
 IF EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'recipe-photos' AND o.name LIKE v_user::text || '/%') THEN
  RAISE EXCEPTION 'photos must be deleted first';
 END IF;
 DELETE FROM auth.users WHERE id = v_user;
END; $$;
REVOKE ALL ON FUNCTION public.delete_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_account() TO authenticated;
