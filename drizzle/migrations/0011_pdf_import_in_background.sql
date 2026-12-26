-- Meal plans are read in parts, in the background, and the PDF is kept so its pages can be shown
-- beside the recipes. The code deployed before this migration ignores the new columns.
ALTER TABLE public.recipe_pdf_imports
 -- The private file; NULL when the person deleted it or the import is older than this migration.
 ADD COLUMN storage_path text,
 -- Which pages were read together and how that went: [{from, to, status, error}].
 ADD COLUMN parts jsonb,
 -- The order's id at Anthropic. Kept until the order is deleted there.
 ADD COLUMN provider_batch_id text,
 -- Set while a read is running, so two open tabs can't both pay for one.
 ADD COLUMN read_started_at timestamptz;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('meal-plan-pdfs', 'meal-plan-pdfs', false, 20971520, ARRAY['application/pdf']);
-- Files are "<user>/<file>.pdf"; everyone reaches only their own folder. Nobody can overwrite a file.
CREATE POLICY meal_plan_pdf_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'meal-plan-pdfs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY meal_plan_pdf_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'meal-plan-pdfs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY meal_plan_pdf_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'meal-plan-pdfs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- Deleting an account now also refuses to leave private PDFs behind.
CREATE OR REPLACE FUNCTION public.delete_account() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
 IF EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id IN ('recipe-photos', 'meal-plan-pdfs') AND o.name LIKE v_user::text || '/%') THEN
  RAISE EXCEPTION 'files must be deleted first';
 END IF;
 DELETE FROM auth.users WHERE id = v_user;
END; $$;
