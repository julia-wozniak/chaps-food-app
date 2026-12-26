import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuthState } from "@/lib/auth-state";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import type { ImportedRecipe } from "@/lib/recipe-import-schema";
import {
  PHOTO_BACKGROUND_MS,
  PHOTO_BUCKET,
  photoRecipeContent,
  photoRecipeHash,
  recipePhotoState,
} from "@/lib/recipe-photo";
import { collectRecipePhotos, listRecipePhotos } from "@/lib/recipe-photo.functions";

export const recipePhotosQueryKey = (userId: string | null) => ["recipe-photos", userId ?? ""];

/** All photos of the signed-in person. Every dish shares this list, so a screen asks for it once. */
function usePhotoJobs() {
  const { userId } = useAuthState();
  const list = useServerFn(listRecipePhotos);
  return useQuery({
    queryKey: recipePhotosQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
    queryFn: () => list(),
  });
}

/** The photo accepted for this exact recipe text; an edited recipe no longer matches its old photo. */
export function useRecipePhoto(importId: string | null, recipe: ImportedRecipe) {
  const { data: hash } = useQuery({
    queryKey: ["photo-recipe-hash", photoRecipeContent(recipe)],
    queryFn: () => photoRecipeHash(recipe),
  });
  const { data: jobs } = usePhotoJobs();
  return recipePhotoState(jobs ?? [], importId, hash);
}

/** Every recipe from the person's meal plans with the state of its photo. */
export function useAllRecipePhotos() {
  const { rows, isLoading, isError } = useApprovedRecipes();
  const own = useMemo(() => rows.filter((row) => row.import_id), [rows]);
  const hashes = useQuery({
    queryKey: ["photo-recipe-hashes", own.map((row) => photoRecipeContent(row.recipe))],
    queryFn: () => Promise.all(own.map((row) => photoRecipeHash(row.recipe))),
  });
  const jobs = usePhotoJobs();
  const photos = useMemo(
    () =>
      jobs.data && hashes.data
        ? own.map((row, i) => ({
            row,
            ...recipePhotoState(jobs.data, row.import_id, hashes.data[i]),
          }))
        : [],
    [own, jobs.data, hashes.data],
  );
  return {
    photos,
    isLoading: isLoading || (own.length > 0 && (jobs.isLoading || hashes.isLoading)),
    isError: isError || jobs.isError,
  };
}

/** Keeps the shared list fresh while photos are being made. Use once per screen. */
export function usePhotoUpdates() {
  const { userId } = useAuthState();
  const client = useQueryClient();
  const collect = useServerFn(collectRecipePhotos);
  const { data: jobs, dataUpdatedAt } = usePhotoJobs();
  const making = jobs?.filter((job) => job.status === "processing") ?? [];
  const waiting = making.length > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(
      () => void client.invalidateQueries({ queryKey: recipePhotosQueryKey(userId) }),
      4000,
    );
    return () => clearInterval(timer);
  }, [waiting, client, userId]);
  // Normally the server that ordered the photos collects them. If it stopped, finish here.
  useQuery({
    queryKey: ["collect-recipe-photos", userId],
    enabled: making.some(
      (job) => dataUpdatedAt - Date.parse(job.created_at) > PHOTO_BACKGROUND_MS,
    ),
    refetchInterval: 30_000,
    queryFn: () => collect(),
  });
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
