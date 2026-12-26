import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { mergeRecipes, type PageRange } from "./pdf-import";
import { cancelPdfRead, collectPdfRead, orderPdfRead, PdfReadError, removePdfRead, type PartToRead } from "./pdf-read.server";
import { importPartsSchema, recipeExtractionSchema, type ImportPart, type RecipeExtraction } from "./recipe-import-schema";

type Client = SupabaseClient<Database>;

/** An order is saved within seconds, so a read without one after this long was interrupted. */
const ORDER_MS = 10 * 60 * 1000;

const COLUMNS = "id,page_count,status,result,parts,provider_batch_id,read_started_at";

const parseParts = (parts: Json | null): ImportPart[] => importPartsSchema.parse(parts ?? []);
const parseResult = (result: Json | null): RecipeExtraction | null => (result ? recipeExtractionSchema.parse(result) : null);

/** Ends a read that brought nothing: pages already read stay, the others can be read again. */
async function giveUp(supabase: Client, owner: string, row: { id: string; result: Json | null; parts: Json | null }, message: string, unknown = false) {
  const parts = parseParts(row.parts).map((part): ImportPart =>
    part.status === "reading" ? { from: part.from, to: part.to, status: "failed", error: message } : part);
  await supabase.from("recipe_pdf_imports").update({
    parts,
    read_started_at: null,
    ...(!row.result && { status: unknown ? "unknown" : "failed", error_message: message }),
  }).eq("id", row.id).eq("owner_id", owner).is("provider_batch_id", null);
}

/** Places the paid order for an import whose `read_started_at` the caller has just set. */
export async function startRead(
  supabase: Client, owner: string,
  row: { id: string; page_count: number; result: Json | null; parts: ImportPart[] }, pdf: Uint8Array, toRead: PartToRead[],
) {
  let batchId: string;
  try {
    batchId = await orderPdfRead(row.id, pdf, row.page_count, toRead);
  } catch (error) {
    const known = error instanceof PdfReadError ? error : new PdfReadError("Nie udało się przygotować PDF do odczytu.", false);
    await giveUp(supabase, owner, row, known.message, known.unknown);
    throw new Error(known.message);
  }
  const { error } = await supabase.from("recipe_pdf_imports").update({ provider_batch_id: batchId }).eq("id", row.id).eq("owner_id", owner);
  if (!error) return;
  // Nobody could collect an order that isn't saved, so stop it before it costs more.
  await cancelPdfRead(batchId).catch(() => console.error("PDF read left running", { importId: row.id, batchId }));
  await giveUp(supabase, owner, row, "Nie udało się zapisać zamówienia. Część odczytu mogła zostać naliczona.", true);
  throw new Error("Nie udało się zapisać zamówienia. Część odczytu mogła zostać naliczona.");
}

/** Saves the finished read of one import and deletes the order at Anthropic. True when nothing is left to do. */
async function collectOne(supabase: Client, owner: string, id: string): Promise<boolean> {
  const imports = () => supabase.from("recipe_pdf_imports");
  const { data: row, error } = await imports().select(COLUMNS).eq("id", id).eq("owner_id", owner).maybeSingle();
  if (error) return false;
  if (!row) return true;
  const batchId = row.provider_batch_id;
  if (row.read_started_at && !batchId) {
    if (Date.now() - Date.parse(row.read_started_at) < ORDER_MS) return false;
    await giveUp(supabase, owner, row, "Odczyt został przerwany przed zamówieniem. Mógł zostać naliczony.", true);
    return true;
  }
  if (!batchId) return true;

  if (row.read_started_at) {
    const parts = parseParts(row.parts);
    const reading: PageRange[] = parts.filter((part) => part.status === "reading");
    const found = await collectPdfRead(row.id, batchId, row.page_count, reading);
    if (!found) return false;
    const old = parseResult(row.result);
    const read = found.flatMap((part) => ("recipes" in part ? [part] : []));
    const failed = found.flatMap((part) => ("error" in part ? [part] : []));
    const recipes = mergeRecipes(old?.recipes ?? [], read.map((part) => ({
      ...part, recipes: part.recipes.map((recipe) => ({ ...recipe, id: crypto.randomUUID() })),
    })));
    const nothing = !old && !read.length;
    const news = recipes.length > (old?.recipes.length ?? 0);
    const { error: saveError } = await imports().update({
      parts: parts.map((part): ImportPart => {
        if (part.status !== "reading") return part;
        const { from, to } = part;
        const problem = failed.find((other) => other.from === from);
        return problem ? { from, to, status: "failed", error: problem.error, ...(problem.refused && { refused: true }) } : { from, to, status: "done" };
      }),
      read_started_at: null,
      error_message: nothing ? failed[0]?.error ?? null : null,
      // New recipes wait for the person's approval; approved ones stay in the cookbook meanwhile.
      ...(nothing ? { status: "failed" } : {
        result: { recipes, warnings: [...(old?.warnings ?? []), ...read.flatMap((part) => part.warnings)] },
        ...((!old || news) && { status: "review" }),
      }),
    }).eq("id", id).eq("owner_id", owner).eq("provider_batch_id", batchId).not("read_started_at", "is", null);
    if (saveError) return false;
  }
  // Only now: the results are safe in the database.
  if (!(await removePdfRead(batchId))) return false;
  await imports().update({ provider_batch_id: null }).eq("id", id).eq("owner_id", owner).eq("provider_batch_id", batchId);
  return true;
}

/** Collects reads until all are settled or the time is up; asks once when `forMs` is 0. */
export async function collectReads(supabase: Client, owner: string, ids: string[], forMs = 0, pauseMs = 10_000) {
  const end = Date.now() + forMs;
  let left = ids;
  while (left.length) {
    const settled = await Promise.all(left.map((id) => collectOne(supabase, owner, id).catch((error) => {
      console.error("PDF read not collected yet", { importId: id, name: error instanceof Error ? error.name : "unknown" });
      return false;
    })));
    left = left.filter((_, i) => !settled[i]);
    if (!left.length || Date.now() + pauseMs >= end) break;
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
  return left.length;
}
