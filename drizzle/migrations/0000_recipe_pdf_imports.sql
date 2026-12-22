CREATE TABLE public.recipe_pdf_imports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL,
 file_name text NOT NULL,
 file_hash text NOT NULL,
 page_count integer NOT NULL,
 status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','review','saved','failed','unknown')),
 result jsonb,
 error_message text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id,file_hash)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_pdf_imports TO authenticated;
GRANT ALL ON public.recipe_pdf_imports TO service_role;
ALTER TABLE public.recipe_pdf_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read imports" ON public.recipe_pdf_imports FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners create imports" ON public.recipe_pdf_imports FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners update imports" ON public.recipe_pdf_imports FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners delete imports" ON public.recipe_pdf_imports FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));