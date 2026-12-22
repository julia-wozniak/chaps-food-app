CREATE TABLE public.recipe_photo_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL, import_id uuid NOT NULL REFERENCES public.recipe_pdf_imports(id) ON DELETE CASCADE,
 recipe_hash text NOT NULL, request_id uuid NOT NULL, status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','ready','failed','unknown')), storage_path text, accepted boolean NOT NULL DEFAULT false, error_message text, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,request_id)
);
GRANT SELECT, INSERT, UPDATE ON public.recipe_photo_jobs TO authenticated;
GRANT ALL ON public.recipe_photo_jobs TO service_role;
ALTER TABLE public.recipe_photo_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY photo_owner_read ON public.recipe_photo_jobs FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()));
CREATE POLICY photo_owner_insert ON public.recipe_photo_jobs FOR INSERT TO authenticated WITH CHECK(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id=import_id AND i.owner_id=(SELECT auth.uid()) AND i.status IN ('review','saved')));
CREATE POLICY photo_owner_update ON public.recipe_photo_jobs FOR UPDATE TO authenticated USING(owner_id=(SELECT auth.uid())) WITH CHECK(owner_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.recipe_pdf_imports i WHERE i.id=import_id AND i.owner_id=(SELECT auth.uid())));
CREATE UNIQUE INDEX photo_unresolved_job ON public.recipe_photo_jobs(owner_id,import_id,recipe_hash) WHERE status IN ('processing','unknown');
CREATE INDEX photo_import_owner ON public.recipe_photo_jobs(owner_id,import_id,created_at DESC);
CREATE POLICY recipe_photo_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='recipe-photos' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
CREATE POLICY recipe_photo_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='recipe-photos' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
