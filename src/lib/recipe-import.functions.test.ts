import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
// The paid call is always mocked.
const { finalMessage } = vi.hoisted(() => ({ finalMessage: vi.fn() }));
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const { default: Real } = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class Fake { beta = { messages: { stream: () => ({ finalMessage }) } }; }
  for (const name of ["APIError", "APIConnectionError", "AuthenticationError", "PermissionDeniedError", "RateLimitError"] as const)
    Object.assign(Fake, { [name]: Real[name] });
  return { default: Fake };
});
import { extractPdfRecipes } from "./recipe-import.functions";

const extract = extractPdfRecipes as unknown as (args: unknown) => Promise<{ cached: boolean }>;
const empty = { recipes: [], warnings: ["Brak przepisów"] };
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
let file: File;
beforeAll(async () => {
  const { PDFDocument } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const pdf = await PDFDocument.create();
  pdf.addPage();
  file = new File([new Uint8Array(await pdf.save())], "plan.pdf", { type: "application/pdf" });
});
afterEach(() => { vi.clearAllMocks(); });

function setup(existing: unknown, { usage = "ok", claimed = true } = {}) {
  finalMessage.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(empty) }] });
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
    single: vi.fn().mockResolvedValue(claimed ? { data: { id: "job" }, error: null } : { data: null, error: { code: "PGRST116" } }),
    then: (resolve: (result: unknown) => unknown) => resolve({ error: null }),
  };
  const rpc = vi.fn().mockResolvedValue({ data: usage, error: null });
  const run = (retry = false) => extract({ data: { file, retry }, context: { userId: "owner", supabase: { from: () => query, rpc } } });
  return { query, rpc, run };
}
const failed = { id: "job", status: "failed", result: null, created_at: minutesAgo(1) };

describe("paid PDF reading", () => {
  it("reads a new PDF once and counts it", async () => {
    const { query, rpc, run } = setup(null);
    expect(await run()).toMatchObject({ cached: false });
    expect(rpc).toHaveBeenCalledWith("claim_ai_usage", { p_kind: "import" });
    expect(query.insert).toHaveBeenCalledTimes(1);
    expect(finalMessage).toHaveBeenCalledTimes(1);
  });
  it("gives every recipe its own id, ignoring any id from the AI", async () => {
    const { query, run } = setup(null);
    const recipe = { id: "00000000-0000-4000-8000-000000000001", name: "Owsianka", ingredients: [], steps: [], pages: [1], notes: "" };
    finalMessage.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ recipes: [recipe, recipe], warnings: [] }) }] });
    await run();
    const ids = query.update.mock.lastCall?.[0].result.recipes.map((r: { id: string }) => r.id);
    expect(new Set([...ids, recipe.id]).size).toBe(3);
  });
  it("returns an earlier result free of charge", async () => {
    const { rpc, run } = setup({ ...failed, status: "review", result: empty });
    expect(await run(true)).toMatchObject({ cached: true });
    expect(rpc).not.toHaveBeenCalled();
    expect(finalMessage).not.toHaveBeenCalled();
  });
  it("stops at the daily limit before creating a job or calling AI", async () => {
    const { query, run } = setup(null, { usage: "user_limit" });
    await expect(run()).rejects.toThrow("Dzienny limit");
    expect(query.insert).not.toHaveBeenCalled();
    expect(finalMessage).not.toHaveBeenCalled();
  });
  it("does not call AI again after a failure", async () => {
    const { run } = setup(null);
    finalMessage.mockRejectedValue(new Error("Timeout"));
    await expect(run()).rejects.toThrow();
    expect(finalMessage).toHaveBeenCalledTimes(1);
  });
});

describe("retrying a failed import", () => {
  it("needs an explicit retry", async () => {
    const { rpc, run } = setup(failed);
    await expect(run()).rejects.toThrow("Spróbuj ponownie");
    expect(rpc).not.toHaveBeenCalled();
    expect(finalMessage).not.toHaveBeenCalled();
  });
  it.each(["failed", "unknown"])("reuses the %s job and counts toward the limit", async (status) => {
    const { query, rpc, run } = setup({ ...failed, status });
    await run(true);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(query.insert).not.toHaveBeenCalled();
    expect(query.update).toHaveBeenCalledWith(expect.objectContaining({ status: "processing", error_message: null }));
    expect(query.eq).toHaveBeenCalledWith("created_at", failed.created_at);
    expect(finalMessage).toHaveBeenCalledTimes(1);
  });
  it("refuses while a read is running, but allows it once the read is dead", async () => {
    const running = setup({ ...failed, status: "processing", created_at: minutesAgo(5) });
    await expect(running.run(true)).rejects.toThrow("właśnie odczytywany");
    expect(finalMessage).not.toHaveBeenCalled();
    const dead = setup({ ...failed, status: "processing", created_at: minutesAgo(31) });
    await dead.run(true);
    expect(finalMessage).toHaveBeenCalledTimes(1);
  });
  it("does not call AI when another retry started first", async () => {
    const { run } = setup(failed, { claimed: false });
    await expect(run(true)).rejects.toThrow("Nie udało się rozpocząć importu");
    expect(finalMessage).not.toHaveBeenCalled();
  });
});
