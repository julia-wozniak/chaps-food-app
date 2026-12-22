-- Private bucket for AI recipe photos. Lovable Cloud created it outside the migrations;
-- the access policies on storage.objects are in 0003_private_recipe_photo_jobs.
INSERT INTO storage.buckets (id, name, public)
VALUES ('recipe-photos', 'recipe-photos', false)
ON CONFLICT (id) DO NOTHING;
