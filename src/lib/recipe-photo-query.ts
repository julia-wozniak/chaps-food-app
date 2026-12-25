import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuthState } from "@/lib/auth-state";
import type { ImportedRecipe } from "@/lib/recipe-import-schema";
import { photoRecipeContent, photoRecipeHash, PHOTO_BUCKET } from "@/lib/recipe-photo";
import { listRecipePhotos } from "@/lib/recipe-photo.functions";

/** Photos made for this exact recipe text; an edited recipe no longer matches its old photo. */
export function useRecipePhotos(importId: string | null, recipe: ImportedRecipe) {
  const { userId } = useAuthState();
  const list = useServerFn(listRecipePhotos);
  const { data: hash } = useQuery({
    queryKey: ["photo-recipe-hash", photoRecipeContent(recipe)],
    queryFn: () => photoRecipeHash(recipe),
  });
  const photos = useQuery({
    queryKey: ["recipe-photos", userId, importId],
    enabled: Boolean(userId && importId),
    // Every dish of one PDF shares this list, so opening a screen asks for it once.
    staleTime: 60_000,
    queryFn: () => list({ data: { importId: importId! } }),
  });
  const matched = photos.data?.filter((photo) => photo.recipe_hash === hash) ?? [];
  return {
    hash,
    photos,
    matched,
    accepted: matched.find((photo) => photo.status === "ready" && photo.accepted),
  };
}

/** Private files: a signed link is made in the browser and renewed, never stored. */
export function useRecipePhotoUrl(photo: { id: string; storage_path: string | null } | undefined) {
  const { userId } = useAuthState();
  return useQuery({
    queryKey: ["recipe-photo-url", userId, photo?.id],
    enabled: Boolean(userId && photo?.storage_path),
    staleTime: 20 * 60 * 1000,
    refetchInterval: 20 * 60 * 1000,
    queryFn: async () => {
      if (!photo?.storage_path) return null;
      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(photo.storage_path, 3600);
      if (error) throw new Error("Nie udało się wczytać zdjęcia.");
      return data.signedUrl;
    },
  });
}
