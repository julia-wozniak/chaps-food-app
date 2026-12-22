CREATE TABLE public.imported_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  import_id uuid NOT NULL REFERENCES public.recipe_pdf_imports(id) ON DELETE CASCADE,
  recipe_index integer NOT NULL CHECK (recipe_index >= 0),
  recipe jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (import_id, recipe_index)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.imported_recipes TO authenticated;
GRANT ALL ON public.imported_recipes TO service_role;
ALTER TABLE public.imported_recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read approved recipes" ON public.imported_recipes FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners insert approved recipes" ON public.imported_recipes FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id = import_id AND i.owner_id = (SELECT auth.uid()) AND i.status = 'saved'));
CREATE POLICY "Owners update approved recipes" ON public.imported_recipes FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id = import_id AND i.owner_id = (SELECT auth.uid()) AND i.status = 'saved'));
CREATE POLICY "Owners delete approved recipes" ON public.imported_recipes FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE INDEX imported_recipes_owner_idx ON public.imported_recipes (owner_id, created_at DESC);
CREATE FUNCTION public.sync_approved_recipe_collection() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'saved' AND NEW.result IS NOT NULL THEN
    INSERT INTO public.imported_recipes (owner_id, import_id, recipe_index, recipe)
    SELECT NEW.owner_id, NEW.id, (entry.ordinality - 1)::integer, entry.value
    FROM jsonb_array_elements(NEW.result->'recipes') WITH ORDINALITY AS entry(value, ordinality)
    ON CONFLICT (import_id, recipe_index) DO UPDATE SET recipe = EXCLUDED.recipe;
    DELETE FROM public.imported_recipes WHERE import_id = NEW.id AND recipe_index >= jsonb_array_length(NEW.result->'recipes');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_approved_recipe_collection() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_approved_recipe_collection() TO authenticated, service_role;
CREATE TRIGGER sync_approved_recipe_collection AFTER UPDATE OF status, result ON public.recipe_pdf_imports FOR EACH ROW EXECUTE FUNCTION public.sync_approved_recipe_collection();
INSERT INTO public.imported_recipes (owner_id, import_id, recipe_index, recipe)
SELECT i.owner_id, i.id, (entry.ordinality - 1)::integer, entry.value
FROM public.recipe_pdf_imports i CROSS JOIN LATERAL jsonb_array_elements(i.result->'recipes') WITH ORDINALITY AS entry(value, ordinality)
WHERE i.status = 'saved' AND i.result IS NOT NULL
ON CONFLICT (import_id, recipe_index) DO NOTHING;