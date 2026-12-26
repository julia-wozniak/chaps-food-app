import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./background.server", () => ({ runInBackground: (work: Promise<unknown>) => { background.push(work); } }));
// The paid service is always mocked.
const { api, background } = vi.hoisted(() => ({
  api: { create: vi.fn(), retrieve: vi.fn(), results: vi.fn(), delete: vi.fn(), cancel: vi.fn() },
  background: [] as Promise<unknown>[],
}));
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const { default: Real } = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class Fake { messages = { batches: api }; }
  for (const name of ["APIError", "APIConnectionError", "AuthenticationError", "PermissionDeniedError", "RateLimitError", "NotFoundError"] as const)
    Object.assign(Fake, { [name]: Real[name] });
  return { default: Fake };
});
import Anthropic from "@anthropic-ai/sdk";
import { PDFDocument } from "pdf-lib/dist/pdf-lib.esm.js";
import * as functions from "./recipe-import.functions";

const OWNER = "00000000-0000-4000-8000-00000000000a";
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
let rows: Row[];
let files: Map<string, Uint8Array>;
let usage: string;
let claims: number;
const claim = async () => { claims++; return { data: usage, error: null }; };

/** Just enough of Supabase to keep rows and files between calls. */
function table() {
  let action: "select" | "insert" | "update" | "delete" = "select";
  let patch: Row = {};
  const filters: ((row: Row) => boolean)[] = [];
  const run = () => {
    if (action === "insert") {
      if (rows.some((row) => row.file_hash === patch.file_hash)) return { data: [], error: { code: "23505" } };
      const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), result: null, parts: null, storage_path: null, provider_batch_id: null, read_started_at: null, ...patch };
      rows.push(row);
      return { data: [row], error: null };
    }
    const found = rows.filter((row) => filters.every((filter) => filter(row)));
    if (action === "update") for (const row of found) Object.assign(row, structuredClone(patch));
    if (action === "delete") rows = rows.filter((row) => !found.includes(row));
    return { data: structuredClone(found), error: null };
  };
  const one = (needed: boolean) => {
    const { data, error } = run();
    return { data: data[0] ?? null, error: error ?? (needed && !data[0] ? { code: "PGRST116" } : null) };
  };
  const query = {
    select: () => query, order: () => query,
    insert: (row: Row) => { action = "insert"; patch = row; return query; },
    update: (row: Row) => { action = "update"; patch = row; return query; },
    delete: () => { action = "delete"; return query; },
    eq: (key: string, value: unknown) => { filters.push((row) => row[key] === value); return query; },
    is: (key: string, value: unknown) => { filters.push((row) => (row[key] ?? null) === value); return query; },
    not: (key: string, _: string, value: unknown) => { filters.push((row) => (row[key] ?? null) !== value); return query; },
    in: (key: string, values: unknown[]) => { filters.push((row) => values.includes(row[key])); return query; },
    or: () => { filters.push((row) => row.read_started_at || row.provider_batch_id); return query; },
    maybeSingle: async () => one(false),
    single: async () => one(true),
    then: (resolve: (value: unknown) => unknown) => resolve(run()),
  };
  return query;
}
const storage = { from: () => ({
  download: async (path: string) => files.has(path) ? { data: new Blob([files.get(path) as BlobPart]), error: null } : { data: null, error: {} },
  remove: async (paths: string[]) => { paths.forEach((path) => files.delete(path)); return { error: null }; },
  list: async () => ({ data: [], error: null }),
}) };
const call = <T = Row>(name: keyof typeof functions, data?: unknown) =>
  (functions[name] as unknown as (args: unknown) => Promise<T>)({ data, context: { userId: OWNER, supabase: { from: table, rpc: claim, storage } } });

const makePdf = async (pages: number) => {
  const pdf = await PDFDocument.create();
  for (let i = 1; i <= pages; i++) pdf.addPage([100 + i, 200]);
  return new Uint8Array(await pdf.save());
};
let pdf: Uint8Array;
const upload = (bytes = pdf) => {
  const fileId = crypto.randomUUID();
  files.set(`${OWNER}/${fileId}.pdf`, bytes);
  return { fileId, fileName: "plan.pdf", consent: true };
};
const start = (bytes = pdf) => call("startPdfImport", upload(bytes));

const recipe = (name: string, page: number, extra: Row = {}) =>
  ({ name, ingredients: [{ name: "Sól", amount: "" }], steps: [], pages: [page], notes: "", meal: "Obiad", day: "", servings: "", unclear: [], ...extra });
const answer = (recipes: Row[], stop_reason = "end_turn") =>
  ({ type: "succeeded", message: { stop_reason, content: [{ type: "text", text: JSON.stringify({ recipes, warnings: [] }) }] } });
const orders = () => api.create.mock.calls.map(([body]) => body.requests as Row[]);
/** Ends the last order with one result per part, in order. */
function finish(...results: Row[]) {
  const requests = orders().at(-1)!;
  api.retrieve.mockResolvedValue({ processing_status: "ended", results_url: "x" });
  api.results.mockResolvedValue(requests.map(({ custom_id }, i) => ({ custom_id, result: results[i] })));
}
const connectionError = () => new Anthropic.APIConnectionError({ message: "offline" });

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The background wait between checks never ends within a test; pdf-lib still needs its short timers.
  vi.useFakeTimers({ toFake: ["setTimeout"], shouldAdvanceTime: true });
  background.length = 0;
  rows = [];
  files = new Map();
  usage = "ok";
  claims = 0;
  pdf ??= await makePdf(12);
  api.create.mockImplementation(async () => {
    api.retrieve.mockResolvedValue({ processing_status: "in_progress" });
    return { id: `batch-${api.create.mock.calls.length}` };
  });
  api.delete.mockResolvedValue({});
  api.cancel.mockResolvedValue({});
});

describe("ordering a paid read", () => {
  it("orders each part once with its neighbouring pages and returns before the read ends", async () => {
    expect(await start()).toMatchObject({ ordered: true });
    expect(orders()).toHaveLength(1);
    const sent = await Promise.all(orders()[0]!.map(async ({ custom_id, params }) => {
      const part = await PDFDocument.load(Buffer.from(params.messages[0].content[0].source.data, "base64"));
      // The test pages have a width of 100 + their number.
      return [custom_id.split("_")[1], part.getPages().map((page) => page.getWidth() - 100).join(), /pages (\S+) of/.exec(params.messages[0].content[1].text)?.[1]];
    }));
    expect(sent).toEqual([["1-4", "1,2,3,4,5", "1–4"], ["5-8", "4,5,6,7,8,9", "2–5"], ["9-12", "8,9,10,11,12", "2–5"]]);
    expect(rows[0]).toMatchObject({ status: "processing", provider_batch_id: "batch-1", page_count: 12 });
    expect(claims).toBe(1);
    expect(files.size).toBe(1);
  });
  it("orders nothing without consent, at the daily limit, without a key or for a bad file", async () => {
    await expect(call("startPdfImport", { ...upload(), consent: false })).rejects.toThrow("Potwierdź zgodę");
    usage = "user_limit";
    await expect(start()).rejects.toThrow("Dzienny limit");
    usage = "ok";
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    await expect(start()).rejects.toThrow("niedostępny");
    await expect(start(new TextEncoder().encode("nie pdf"))).rejects.toThrow("nie jest dokumentem PDF");
    await expect(start(await makePdf(51))).rejects.toThrow("maksymalnie 50 stron");
    expect(api.create).not.toHaveBeenCalled();
    expect(rows).toEqual([]);
    expect(files.size).toBe(0);
  });
  it("never pays twice for the same document", async () => {
    const first = await start();
    expect(await start()).toEqual({ id: first.id, ordered: false });
    finish(answer([recipe("Zupa", 1)]), answer([]), answer([]));
    await call("collectPdfImports");
    expect(await start()).toEqual({ id: first.id, ordered: false });
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(files.size).toBe(1);
  });
  it("gives an older import its file back free of charge", async () => {
    await start();
    finish(answer([recipe("Zupa", 1)]), answer([]), answer([]));
    await call("collectPdfImports");
    await call("deleteImportFile", { id: rows[0]!.id });
    expect([files.size, rows[0]!.storage_path]).toEqual([0, null]);
    expect(await call("startPdfImport", { ...upload(), consent: false })).toMatchObject({ ordered: false });
    expect(files.has(rows[0]!.storage_path)).toBe(true);
    expect(claims).toBe(1);
  });
  it("tells a refused order from one that may have been billed, and repeats neither by itself", async () => {
    api.create.mockRejectedValueOnce(connectionError());
    await expect(start()).rejects.toThrow("mógł zostać naliczony");
    expect(rows[0]).toMatchObject({ status: "unknown", read_started_at: null });
    rows = [];
    api.create.mockRejectedValueOnce(new Anthropic.RateLimitError(429, {}, "busy", new Headers()));
    await expect(start()).rejects.toThrow("chwilowo zajęte");
    expect(rows[0]).toMatchObject({ status: "failed", read_started_at: null });
    expect(api.create).toHaveBeenCalledTimes(2);
    // The file stays, so the person can order again without choosing it.
    await call("readMissingPages", { id: rows[0]!.id });
    expect(orders()[2]).toHaveLength(3);
    expect(rows[0]).toMatchObject({ status: "processing", error_message: null });
  });
});

describe("collecting a read", () => {
  it("waits while Anthropic is still reading or can't be reached", async () => {
    await start();
    expect(await call("collectPdfImports")).toEqual({ left: 1 });
    api.retrieve.mockRejectedValueOnce(connectionError());
    expect(await call("collectPdfImports")).toEqual({ left: 1 });
    expect(rows[0]).toMatchObject({ status: "processing", provider_batch_id: "batch-1" });
  });
  it("saves recipes with document page numbers and own ids, then deletes the order", async () => {
    await start();
    finish(answer([recipe("Owsianka", 1, { id: OWNER })]), answer([recipe("Zupa", 2), recipe("Ryba", 6)]), answer([recipe("Ryba", 2)]));
    expect(await call("collectPdfImports")).toEqual({ left: 0 });
    const { recipes } = rows[0]!.result;
    expect(recipes.map((r: Row) => [r.name, r.pages])).toEqual([["Owsianka", [1]], ["Zupa", [5]], ["Ryba", [9]]]);
    expect(new Set([OWNER, ...recipes.map((r: Row) => r.id)]).size).toBe(4);
    expect(rows[0]).toMatchObject({ status: "review", read_started_at: null, provider_batch_id: null });
    expect(api.delete).toHaveBeenCalledWith("batch-1");
  });
  it("tries again to delete the order when that failed", async () => {
    await start();
    finish(answer([]), answer([]), answer([]));
    api.delete.mockRejectedValueOnce(connectionError());
    expect(await call("collectPdfImports")).toEqual({ left: 1 });
    expect(rows[0]).toMatchObject({ status: "review", provider_batch_id: "batch-1" });
    expect(await call("collectPdfImports")).toEqual({ left: 0 });
    expect(api.results).toHaveBeenCalledTimes(1);
    expect(rows[0]!.provider_batch_id).toBeNull();
  });
  it("keeps the good parts when one fails and orders only that one again", async () => {
    await start();
    finish(answer([recipe("Owsianka", 1)]), { type: "errored" }, answer([recipe("Ryba", 2)], "refusal"));
    await call("collectPdfImports");
    expect(rows[0]!.parts).toEqual([
      { from: 1, to: 4, status: "done" },
      { from: 5, to: 8, status: "failed", error: "AI nie odczytało tych stron." },
      { from: 9, to: 12, status: "failed", error: "AI odmówiło odczytu tych stron.", refused: true },
    ]);
    const id = rows[0]!.id;
    const [owsianka] = rows[0]!.result.recipes;
    await call("saveRecipeImport", { id, result: { recipes: [{ ...owsianka, name: "Owsianka z cynamonem" }], warnings: [] }, removed: [], approve: true });
    await call("readMissingPages", { id });
    expect(orders()[1]!.map((r) => [r.custom_id.split("_")[1], r.params.model])).toEqual([["5-8", "claude-opus-5-5"], ["9-12", "claude-opus-4-8"]]);
    await expect(call("readMissingPages", { id })).rejects.toThrow("właśnie odczytywany");
    await expect(call("saveRecipeImport", { id, result: rows[0]!.result, removed: [], approve: true })).rejects.toThrow("Trwa odczyt");
    expect(rows[0]!.status).toBe("saved");
    finish(answer([recipe("Zupa", 2)]), answer([]));
    await call("collectPdfImports");
    expect(rows[0]!.result.recipes.map((r: Row) => r.name)).toEqual(["Owsianka z cynamonem", "Zupa"]);
    expect(rows[0]!.result.recipes[0].id).toBe(owsianka.id);
    expect(rows[0]).toMatchObject({ status: "review", provider_batch_id: null });
    expect(rows[0]!.parts.every((part: Row) => part.status === "done")).toBe(true);
    expect(claims).toBe(2);
  });
  it.each([
    ["cut off", answer([], "max_tokens"), "zbyt długie"],
    ["not JSON", { type: "succeeded", message: { stop_reason: "end_turn", content: [{ type: "text", text: "{" }] } }, "niepełny wynik"],
    ["naming a page outside the document", answer([recipe("Zupa", 99)]), "niepełny wynik"],
    ["expired", { type: "expired" }, "24 godziny"],
    ["canceled", { type: "canceled" }, "przerwany"],
  ])("says why a read that was %s brought nothing", async (_, result, message) => {
    await start();
    finish(result, result, result);
    await call("collectPdfImports");
    expect(rows[0]).toMatchObject({ status: "failed", result: null, read_started_at: null });
    expect(rows[0]!.error_message).toContain(message);
  });
  it("ignores results of another import", async () => {
    await start();
    finish(answer([]), answer([]), answer([]));
    api.results.mockResolvedValue([{ custom_id: `${OWNER}_1-4`, result: answer([recipe("Cudze", 1)]) }]);
    await call("collectPdfImports");
    expect(rows[0]).toMatchObject({ status: "failed", result: null });
  });
  it("asks about a recipe without a page instead of guessing one", async () => {
    await start();
    finish(answer([recipe("Zupa", 1, { pages: [] })]), answer([]), answer([]));
    await call("collectPdfImports");
    expect(rows[0]!.result.recipes[0]).toMatchObject({ pages: [1, 2, 3, 4], unclear: [expect.stringContaining("nie podało strony")] });
  });
  it("gives up on an order that was never saved", async () => {
    await start();
    Object.assign(rows[0]!, { provider_batch_id: null });
    expect(await call("collectPdfImports")).toEqual({ left: 1 });
    rows[0]!.read_started_at = new Date(Date.now() - 11 * 60_000).toISOString();
    expect(await call("collectPdfImports")).toEqual({ left: 0 });
    expect(rows[0]).toMatchObject({ status: "unknown", read_started_at: null });
  });
});

describe("approving and deleting", () => {
  const read = async (...recipes: Row[]) => {
    await start();
    finish(answer(recipes), answer([]), answer([]));
    await call("collectPdfImports");
    return rows[0]!.id as string;
  };
  it("keeps corrections without approving, and approves only when every doubt is settled", async () => {
    const id = await read(recipe("Zupa", 1, { unclear: ["Czy to 40 g?"] }));
    const result = structuredClone(rows[0]!.result);
    await expect(call("saveRecipeImport", { id, result, removed: [], approve: true })).rejects.toThrow("nie jest pewne");
    result.recipes[0].unclear = [];
    await call("saveRecipeImport", { id, result, removed: [], approve: false });
    expect(rows[0]).toMatchObject({ status: "review", result });
    await call("saveRecipeImport", { id, result, removed: [], approve: true });
    expect(rows[0]!.status).toBe("saved");
  });
  it("refuses an out-of-date screen that would lose recipes", async () => {
    const id = await read(recipe("Zupa", 1), recipe("Ryba", 2));
    const { recipes } = rows[0]!.result;
    const result = { recipes: [recipes[0]], warnings: [] };
    await expect(call("saveRecipeImport", { id, result, removed: [], approve: true })).rejects.toThrow("nowe przepisy");
    await call("saveRecipeImport", { id, result, removed: [recipes[1].id], approve: true });
    expect(rows[0]!.result.recipes).toHaveLength(1);
  });
  it("stops a read at Anthropic and deletes nothing before it ends", async () => {
    await start();
    const { id } = rows[0]!;
    await expect(call("deleteRecipeImport", { id })).rejects.toThrow("Najpierw przerwij");
    await expect(call("deleteImportFile", { id })).rejects.toThrow("Najpierw przerwij");
    await call("cancelPdfImport", { id });
    expect(api.cancel).toHaveBeenCalledWith("batch-1");
    finish({ type: "canceled" }, { type: "canceled" }, { type: "canceled" });
    await call("collectPdfImports");
    await call("deleteRecipeImport", { id });
    expect([rows.length, files.size]).toEqual([0, 0]);
  });
});
