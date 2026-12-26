import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AiLimitError, claimAiUsage } from "./ai-usage";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { importedRecipeSchema } from "./recipe-import-schema";
import { buildRecipePhotoPrompt, photoRecipeHash, PHOTO_BACKGROUND_MS, PHOTO_BUCKET } from "./recipe-photo";

/** Safely below the 300 s a server function may run, counting the ordering itself. */
const COLLECT_MS = 240_000;

export const listRecipePhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase.from("recipe_photo_jobs")
      .select("id,import_id,recipe_hash,status,storage_path,accepted,error_message,created_at")
      .eq("owner_id", context.userId).order("created_at", { ascending: false });
    if (error) throw new Error("Nie udało się wczytać zdjęć.");
    return rows;
  });

/**
 * Orders photos of the caller's own saved recipes and returns at once; the photos are collected
 * in the background. Never orders a second photo while one is being made.
 */
export const orderRecipePhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({
    recipeIds: z.array(z.string().uuid()).min(1).max(100),
    consent: z.literal(true),
    /** Set only by "Zrób nowe": without it a recipe that already has a photo is left alone. */
    again: z.boolean(),
  }).parse(value))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const key = process.env["FAL_KEY"];
    if (!key) throw new Error("Robienie zdjęć jest chwilowo niedostępne.");
    // The recipe text comes from the database, never from the browser.
    const [recipes, jobs] = await Promise.all([
      supabase.from("recipes").select("id,import_id,content").eq("owner_id", userId).in("id", data.recipeIds),
      supabase.from("recipe_photo_jobs").select("import_id,recipe_hash,status").eq("owner_id", userId),
    ]);
    if (recipes.error || jobs.error) throw new Error("Nie udało się sprawdzić przepisów. Nic nie zamówiono.");
    const taken = new Set(jobs.data
      .filter((job) => job.status === "processing" || job.status === "unknown" || (job.status === "ready" && !data.again))
      .map((job) => `${job.import_id} ${job.recipe_hash}`));

    const { orderFalPhoto, FalPhotoError } = await import("./fal-photo.server");
    const { collectPhotos, failPhoto } = await import("./recipe-photo-jobs.server");
    const ordered: { id: string; import_id: string; provider_request_id: string }[] = [];
    let problem: string | null = null;
    let stop = false;
    const queue = [...recipes.data];
    const work = async () => {
      for (let row = queue.shift(); row && !stop; row = queue.shift()) {
        if (!row.import_id) continue;
        const recipe = importedRecipeSchema.parse(row.content);
        const hash = await photoRecipeHash(recipe);
        const slot = `${row.import_id} ${hash}`;
        if (taken.has(slot)) continue;
        taken.add(slot);
        try {
          await claimAiUsage(supabase, "photo");
        } catch (error) {
          problem = error instanceof AiLimitError ? error.message : "Nie udało się sprawdzić dziennego limitu AI. Spróbuj później.";
          stop = true;
          return;
        }
        // The database allows one unfinished photo per recipe, so two open tabs can't both pay.
        const { data: job, error } = await supabase.from("recipe_photo_jobs")
          .insert({ owner_id: userId, import_id: row.import_id, recipe_hash: hash, request_id: crypto.randomUUID() })
          .select("id").single();
        if (error || !job) {
          problem ??= "Części zdjęć nie udało się zamówić. Spróbuj ponownie.";
          continue;
        }
        try {
          const id = await orderFalPhoto(buildRecipePhotoPrompt(recipe), key);
          const photo = { id: job.id, import_id: row.import_id, provider_request_id: id };
          ordered.push(photo);
          // Kept in the database too, so a later visit can collect the photo if this server stops.
          await supabase.from("recipe_photo_jobs").update({ provider_request_id: id })
            .eq("id", job.id).eq("owner_id", userId);
        } catch (error) {
          const message = error instanceof FalPhotoError ? error.message : "Nie udało się zamówić zdjęcia.";
          await failPhoto(supabase, userId, job.id, message);
          problem = message;
          if (!(error instanceof FalPhotoError) || error.stop) stop = true;
        }
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    if (ordered.length) {
      const { runInBackground } = await import("./background.server");
      runInBackground(collectPhotos(supabase, userId, ordered, key, COLLECT_MS));
    }
    return { ordered: ordered.length, problem: problem as string | null };
  });

/** Finishes photos whose server stopped before collecting them. Orders nothing. */
export const collectRecipePhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: jobs, error } = await supabase.from("recipe_photo_jobs")
      .select("id,import_id,provider_request_id").eq("owner_id", userId).eq("status", "processing")
      .lt("created_at", new Date(Date.now() - PHOTO_BACKGROUND_MS).toISOString());
    if (error) throw new Error("Nie udało się wczytać zdjęć.");
    const key = process.env["FAL_KEY"];
    if (!key || !jobs.length) return { left: jobs.length };
    const { collectPhotos, failPhoto } = await import("./recipe-photo-jobs.server");
    // Without the order's id there is nothing to ask for.
    await Promise.all(jobs.filter((job) => !job.provider_request_id).map((job) =>
      failPhoto(supabase, userId, job.id, "Zamówienie zdjęcia zostało przerwane. Operacja mogła zostać naliczona.")));
    const known = jobs.flatMap((job) => job.provider_request_id ? [{ ...job, provider_request_id: job.provider_request_id }] : []);
    return { left: await collectPhotos(supabase, userId, known, key) };
  });

export const acceptRecipePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ id: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("recipe_photo_jobs")
      .update({ accepted: true }).eq("id", data.id).eq("owner_id", context.userId).eq("status", "ready").select("id").single();
    if (error || !row) throw new Error("Nie udało się zatwierdzić zdjęcia.");
    return { id: row.id };
  });

/** Deletes a photo the person didn't accept. An older accepted photo comes back. */
export const rejectRecipePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ id: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("recipe_photo_jobs")
      .select("id,storage_path").eq("id", data.id).eq("owner_id", context.userId)
      .eq("status", "ready").eq("accepted", false).single();
    if (error || !row) throw new Error("Nie udało się odrzucić zdjęcia.");
    if (row.storage_path) {
      const { error: fileError } = await context.supabase.storage.from(PHOTO_BUCKET).remove([row.storage_path]);
      if (fileError) throw new Error("Nie udało się odrzucić zdjęcia.");
    }
    const { error: updateError } = await context.supabase.from("recipe_photo_jobs")
      .update({ status: "failed", storage_path: null, error_message: null }).eq("id", row.id).eq("owner_id", context.userId);
    if (updateError) throw new Error("Nie udało się odrzucić zdjęcia.");
    return { id: row.id };
  });
