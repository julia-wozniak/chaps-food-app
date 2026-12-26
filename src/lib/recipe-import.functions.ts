import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { claimAiUsage } from "./ai-usage";
import { PDF_BUCKET, planParts } from "./pdf-import";
import { removeFolder } from "./private-files";
import { importedRecipeSchema, importPartsSchema, MAX_PDF_PAGES, recipeExtractionSchema, validatePdfHeader, type ImportPart } from "./recipe-import-schema";

/** Safely below the 300 s a server function may run, counting the ordering itself. */
const COLLECT_MS = 200_000;

/** The last order must be deleted at Anthropic before the next one replaces its id. */
const STILL_CLOSING = "Poprzedni odczyt nie jest jeszcze zamknięty. Spróbuj za kilka minut. Nic nie zamówiono.";

const byId = (value: unknown) => z.object({ id: z.string().uuid() }).parse(value);

export const listApprovedRecipes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("recipes")
      .select("id,import_id,content")
      .eq("owner_id", context.userId).order("created_at", { ascending: false }).order("position", { ascending: true });
    if (error) throw new Error("Nie udało się odczytać Twoich przepisów.");
    return data.map((row) => ({ id: row.id, import_id: row.import_id, recipe: importedRecipeSchema.parse(row.content) }));
  });

/** Everything about the imports except their recipes, so any screen can ask for it. */
export const listRecipeImports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("recipe_pdf_imports")
      .select("id,file_name,file_hash,page_count,status,error_message,created_at,storage_path,parts,provider_batch_id,read_started_at")
      .eq("owner_id", context.userId).order("created_at", { ascending: false });
    if (error) throw new Error("Nie udało się odczytać Twoich importów.");
    return data.map(({ provider_batch_id, read_started_at, parts, ...row }) => ({
      ...row,
      parts: importPartsSchema.parse(parts ?? []),
      reading: Boolean(read_started_at),
      /** Something is still waiting at Anthropic: results to collect or an order to delete. */
      collect: Boolean(read_started_at || provider_batch_id),
    }));
  });

export const getImportedRecipes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(byId)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("recipe_pdf_imports")
      .select("result").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (error || !row?.result) throw new Error("Nie udało się wczytać przepisów z tego jadłospisu.");
    return recipeExtractionSchema.parse(row.result);
  });

/**
 * Orders the reading of a PDF that the browser has just put in the person's private folder.
 * Returns at once; the recipes are collected in the background. A document that was already read
 * is never read (or billed) again: its import only gets the file back.
 */
export const startPdfImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({
    fileId: z.string().uuid(),
    fileName: z.string().min(1).transform((name) => name.slice(0, 250)),
    /** Needed only when the document really has to be read. */
    consent: z.boolean(),
  }).parse(value))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const imports = () => supabase.from("recipe_pdf_imports");
    const files = supabase.storage.from(PDF_BUCKET);
    const path = `${userId}/${data.fileId}.pdf`;
    let kept = false;
    try {
      const { data: file, error: fileError } = await files.download(path);
      if (fileError || !file) throw new Error("Nie udało się wczytać przesłanego pliku. Spróbuj ponownie.");
      const pdf = new Uint8Array(await file.arrayBuffer());
      validatePdfHeader(pdf);
      const pageCount = await countPages(pdf);
      const digest = await crypto.subtle.digest("SHA-256", pdf);
      const hash = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, "0")).join("");
      const { data: existing, error: lookupError } = await imports()
        .select("id,result,read_started_at,storage_path,provider_batch_id").eq("owner_id", userId).eq("file_hash", hash).maybeSingle();
      if (lookupError) throw new Error("Nie udało się sprawdzić poprzednich importów. Nic nie zamówiono.");
      if (existing?.read_started_at) return { id: existing.id, ordered: false };
      if (existing?.result) {
        if (!existing.storage_path) {
          const { error } = await imports().update({ storage_path: path }).eq("id", existing.id).eq("owner_id", userId);
          kept = !error;
        }
        return { id: existing.id, ordered: false };
      }
      if (!data.consent) throw new Error("Potwierdź zgodę na odczyt AI. Nic nie zamówiono.");
      if (!process.env["ANTHROPIC_API_KEY"]) throw new Error("Odczyt PDF jest chwilowo niedostępny. Nic nie zamówiono.");
      const { startRead, collectReads } = await import("./pdf-import-jobs.server");
      if (existing?.provider_batch_id && (await collectReads(supabase, userId, [existing.id]))) throw new Error(STILL_CLOSING);
      await claimAiUsage(supabase, "import");
      const parts = planParts(pageCount).map((part): ImportPart => ({ ...part, status: "reading" }));
      const start = { status: "processing", error_message: null, storage_path: path, parts, provider_batch_id: null, read_started_at: new Date().toISOString() };
      // Only one of two simultaneous attempts passes: the hash is unique and a running read is not taken over.
      const { data: job, error: jobError } = existing
        ? await imports().update(start).eq("id", existing.id).eq("owner_id", userId).is("read_started_at", null).is("result", null).select("id").single()
        : await imports().insert({ ...start, owner_id: userId, file_name: data.fileName, file_hash: hash, page_count: pageCount }).select("id").single();
      if (jobError || !job) throw new Error("Nie udało się rozpocząć odczytu. Nic nie zamówiono.");
      kept = true;
      if (existing?.storage_path) await files.remove([existing.storage_path]);
      await startRead(supabase, userId, { id: job.id, page_count: pageCount, result: null, parts }, pdf, parts);
      const { runInBackground } = await import("./background.server");
      runInBackground(collectReads(supabase, userId, [job.id], COLLECT_MS));
      return { id: job.id, ordered: true };
    } finally {
      if (!kept) await files.remove([path]);
    }
  });

async function countPages(pdf: Uint8Array): Promise<number> {
  const { PDFDocument } = await import("pdf-lib/dist/pdf-lib.esm.js");
  let count: number;
  try {
    count = (await PDFDocument.load(pdf)).getPageCount();
  } catch {
    throw new Error("PDF jest uszkodzony lub zabezpieczony hasłem. Prześlij odblokowany dokument.");
  }
  if (count < 1 || count > MAX_PDF_PAGES) throw new Error("PDF może zawierać maksymalnie 50 stron. Podziel większy jadłospis.");
  return count;
}

/** Orders again only the pages that were not read. Recipes read earlier stay as they are. */
export const readMissingPages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) => z.object({ id: z.string().uuid(), consent: z.literal(true) }).parse(value))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase.from("recipe_pdf_imports")
      .select("id,page_count,status,result,parts,storage_path,read_started_at,provider_batch_id").eq("id", data.id).eq("owner_id", userId).maybeSingle();
    if (error || !row) throw new Error("Nie udało się sprawdzić importu. Nic nie zamówiono.");
    if (row.read_started_at) throw new Error("Ten dokument jest właśnie odczytywany.");
    if (!row.storage_path) throw new Error("Pliku PDF nie ma już na koncie. Wybierz go jeszcze raz.");
    const saved = importPartsSchema.parse(row.parts ?? []);
    const failed = saved.filter((part) => part.status === "failed");
    if (!failed.length) throw new Error("Wszystkie strony są już odczytane.");
    const { data: file, error: fileError } = await supabase.storage.from(PDF_BUCKET).download(row.storage_path);
    if (fileError || !file) throw new Error("Nie udało się wczytać pliku PDF. Nic nie zamówiono.");
    if (!process.env["ANTHROPIC_API_KEY"]) throw new Error("Odczyt PDF jest chwilowo niedostępny. Nic nie zamówiono.");
    const { startRead, collectReads } = await import("./pdf-import-jobs.server");
    if (row.provider_batch_id && (await collectReads(supabase, userId, [row.id]))) throw new Error(STILL_CLOSING);
    await claimAiUsage(supabase, "import");
    const parts = saved.map((part): ImportPart => (part.status === "failed" ? { from: part.from, to: part.to, status: "reading" } : part));
    const { data: job, error: jobError } = await supabase.from("recipe_pdf_imports")
      .update({ parts, provider_batch_id: null, read_started_at: new Date().toISOString(), error_message: null, ...(!row.result && { status: "processing" }) })
      .eq("id", row.id).eq("owner_id", userId).is("read_started_at", null).is("provider_batch_id", null).select("id").single();
    if (jobError || !job) throw new Error("Nie udało się rozpocząć odczytu. Nic nie zamówiono.");
    await startRead(supabase, userId, { ...row, parts }, new Uint8Array(await file.arrayBuffer()), failed);
    const { runInBackground } = await import("./background.server");
    runInBackground(collectReads(supabase, userId, [row.id], COLLECT_MS));
    return { id: row.id };
  });

/** Collects finished reads and deletes their orders at Anthropic. Orders nothing. */
export const collectPdfImports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rows, error } = await context.supabase.from("recipe_pdf_imports")
      .select("id").eq("owner_id", context.userId).or("read_started_at.not.is.null,provider_batch_id.not.is.null");
    if (error) throw new Error("Nie udało się odczytać Twoich importów.");
    if (!rows.length || !process.env["ANTHROPIC_API_KEY"]) return { left: rows.length };
    const { collectReads } = await import("./pdf-import-jobs.server");
    return { left: await collectReads(context.supabase, context.userId, rows.map((row) => row.id)) };
  });

/** Stops a running read. Parts finished before that are still collected. */
export const cancelPdfImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(byId)
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("recipe_pdf_imports")
      .select("provider_batch_id,read_started_at").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (error || !row) throw new Error("Nie udało się przerwać odczytu. Spróbuj ponownie.");
    if (!row.read_started_at) return { id: data.id };
    if (!row.provider_batch_id) throw new Error("Zamówienie jest właśnie wysyłane. Spróbuj za chwilę.");
    const { cancelPdfRead } = await import("./pdf-read.server");
    try {
      await cancelPdfRead(row.provider_batch_id);
    } catch {
      throw new Error("Nie udało się przerwać odczytu. Spróbuj ponownie.");
    }
    return { id: data.id };
  });

/** Keeps the person's corrections (`approve: false`) or approves the recipes for the cookbook. */
export const saveRecipeImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid(),
    result: recipeExtractionSchema,
    /** Recipes the person deleted, so any other missing one means this screen is out of date. */
    removed: z.array(z.string().uuid()),
    approve: z.boolean(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const imports = () => context.supabase.from("recipe_pdf_imports");
    const { data: row, error: lookupError } = await imports()
      .select("result,read_started_at").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (lookupError || !row?.result) throw new Error("Nie udało się zapisać przepisów.");
    if (row.read_started_at) throw new Error("Trwa odczyt brakujących stron. Zapisz zmiany, gdy się skończy.");
    const sent = new Set([...data.removed, ...data.result.recipes.map((recipe) => recipe.id)]);
    if (recipeExtractionSchema.parse(row.result).recipes.some((recipe) => !sent.has(recipe.id)))
      throw new Error("W tym jadłospisie są nowe przepisy. Odśwież stronę, aby je zobaczyć.");
    if (data.approve && data.result.recipes.some((recipe) => recipe.unclear?.length))
      throw new Error("Najpierw sprawdź miejsca, których AI nie jest pewne.");
    const { data: saved, error } = await imports()
      .update({ result: data.result, status: data.approve ? "saved" : "review" }).eq("id", data.id).eq("owner_id", context.userId)
      .in("status", data.approve ? ["review", "saved"] : ["review"]).is("read_started_at", null).select("id").single();
    if (error || !saved) throw new Error("Nie udało się zapisać przepisów.");
    return { id: saved.id };
  });

/** Deletes only the PDF; its recipes stay. */
export const deleteImportFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(byId)
  .handler(async ({ data, context }) => {
    const imports = () => context.supabase.from("recipe_pdf_imports");
    const { data: row, error } = await imports().select("storage_path,read_started_at").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (error || !row) throw new Error("Nie udało się usunąć pliku. Spróbuj ponownie.");
    if (row.read_started_at) throw new Error("Ten dokument jest właśnie odczytywany. Najpierw przerwij odczyt.");
    if (!row.storage_path) return { id: data.id };
    const { error: fileError } = await context.supabase.storage.from(PDF_BUCKET).remove([row.storage_path]);
    if (fileError) throw new Error("Nie udało się usunąć pliku. Spróbuj ponownie.");
    const { error: updateError } = await imports().update({ storage_path: null }).eq("id", data.id).eq("owner_id", context.userId);
    if (updateError) throw new Error("Nie udało się usunąć pliku. Spróbuj ponownie.");
    return { id: data.id };
  });

/** Deletes an import with its recipes, photos and PDF. */
export const deleteRecipeImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(byId)
  .handler(async ({ data, context }) => {
    const { data: row, error: lookupError } = await context.supabase.from("recipe_pdf_imports")
      .select("id,storage_path,provider_batch_id,read_started_at").eq("id", data.id).eq("owner_id", context.userId).maybeSingle();
    if (lookupError || !row) throw new Error("Nie udało się usunąć importu. Spróbuj ponownie.");
    if (row.read_started_at) throw new Error("Ten dokument jest właśnie odczytywany. Najpierw przerwij odczyt.");
    if (row.provider_batch_id) {
      const { removePdfRead } = await import("./pdf-read.server");
      if (!(await removePdfRead(row.provider_batch_id))) throw new Error("Nie udało się usunąć importu. Spróbuj ponownie.");
    }
    await removeFolder(context.supabase, `${context.userId}/${row.id}`);
    if (row.storage_path) {
      const { error: fileError } = await context.supabase.storage.from(PDF_BUCKET).remove([row.storage_path]);
      if (fileError) throw new Error("Nie udało się usunąć plików. Spróbuj ponownie.");
    }
    const { error } = await context.supabase.from("recipe_pdf_imports")
      .delete().eq("id", row.id).eq("owner_id", context.userId);
    if (error) throw new Error("Nie udało się usunąć importu. Spróbuj ponownie.");
    return { id: row.id };
  });
