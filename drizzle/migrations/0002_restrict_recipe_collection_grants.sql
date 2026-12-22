REVOKE ALL ON TABLE public.imported_recipes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.imported_recipes TO authenticated;
GRANT ALL ON public.imported_recipes TO service_role;