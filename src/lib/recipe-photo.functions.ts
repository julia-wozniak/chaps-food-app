import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { claimAiUsage } from "./ai-usage";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { importedRecipeSchema, recipeExtractionSchema } from "./recipe-import-schema";
import { buildRecipePhotoPrompt, photoRecipeHash, PHOTO_BUCKET } from "./recipe-photo";

export const listRecipePhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ importId: z.string().uuid() }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("recipe_photo_jobs")
      .select("id,recipe_hash,status,storage_path,accepted,error_message,created_at")
      .eq("owner_id", context.userId).eq("import_id", data.importId).order("created_at", { ascending: false });
    if (error) throw new Error("Nie udało się wczytać zdjęć.");
    return rows;
  });

export const generateRecipePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({
    importId: z.string().uuid(), recipe: importedRecipeSchema, requestId: z.string().uuid(),
    consent: z.literal(true), regenerate: z.boolean(),
  }).parse(value))
  .handler(async ({ data, context }) => {
    const { data: source, error: sourceError } = await context.supabase.from("recipe_pdf_imports")
      .select("id,status,result").eq("id", data.importId).eq("owner_id", context.userId).single();
    if (sourceError || !source || !["review", "saved"].includes(source.status)) throw new Error("Najpierw otwórz własny ukończony import.");
    const hash = await photoRecipeHash(data.recipe);
    // Generate only from a saved review version, never arbitrary browser-supplied content.
    const recipes = recipeExtractionSchema.parse(source.result).recipes;
    const hashes = await Promise.all(recipes.map(photoRecipeHash));
    if (!hashes.includes(hash)) throw new Error("Zapisz zmiany przepisu przed wygenerowaniem zdjęcia.");
    const { data: prior, error: priorError } = await context.supabase.from("recipe_photo_jobs")
      .select("id,status,request_id").eq("owner_id", context.userId).eq("import_id", data.importId).eq("recipe_hash", hash);
    if (priorError) throw new Error("Nie udało się sprawdzić poprzednich generacji.");
    if (prior.some((job) => job.request_id === data.requestId)) return { id: prior.find((job) => job.request_id === data.requestId)?.id };
    if (prior.some((job) => ["processing", "unknown"].includes(job.status))) throw new Error("Poprzednia generacja ma niepotwierdzony wynik. Nie ponawiamy płatnej operacji; sprawdź jej rozliczenie.");
    if (prior.some((job) => job.status === "ready") && !data.regenerate) throw new Error("Zdjęcie już istnieje. Nową wersję zamów przez „Wygeneruj ponownie”.");
    const key = process.env["FAL_KEY"];
    if (!key) throw new Error("Generowanie zdjęć jest chwilowo niedostępne.");
    const { generateFalPhoto, FalPhotoError } = await import("./fal-photo.server");
    await claimAiUsage(context.supabase, "photo");
    const { data: job, error: insertError } = await context.supabase.from("recipe_photo_jobs")
      .insert({ owner_id: context.userId, import_id: data.importId, recipe_hash: hash, request_id: data.requestId })
      .select("id").single();
    if (insertError || !job) throw new Error("Nie rozpoczęto generowania. Sprawdź historię zdjęć przed ponowieniem.");
    try {
      const { bytes, contentType, extension } = await generateFalPhoto(buildRecipePhotoPrompt(data.recipe), key);
      const path = `${context.userId}/${data.importId}/${job.id}.${extension}`;
      const { error: uploadError } = await context.supabase.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType, upsert: false });
      if (uploadError) throw new Error("Zdjęcie powstało, ale zapis nie powiódł się. Nie generuj go ponownie bez sprawdzenia.");
      const { error: updateError } = await context.supabase.from("recipe_photo_jobs")
        .update({ status: "ready", storage_path: path }).eq("id", job.id).eq("owner_id", context.userId);
      if (updateError) throw new Error("Nie potwierdzono zapisu zdjęcia. Nie ponawiaj generowania.");
      return { id: job.id };
    } catch (error) {
      const uncertain = !(error instanceof FalPhotoError) || error.uncertain;
      const message = error instanceof FalPhotoError ? error.message
        : "Nie potwierdzono generowania lub zapisu zdjęcia. Operacja mogła zostać naliczona w Fal.ai; nie ponawiaj jej bez sprawdzenia.";
      console.error("Recipe photo failed", { jobId: job.id, uncertain });
      await context.supabase.from("recipe_photo_jobs").update({ status: uncertain ? "unknown" : "failed", error_message: message })
        .eq("id", job.id).eq("owner_id", context.userId);
      throw new Error(message);
    }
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