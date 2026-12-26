-- The order's id at Fal.ai, so a photo can be collected after the page or the server stopped.
ALTER TABLE public.recipe_photo_jobs ADD COLUMN provider_request_id text;
