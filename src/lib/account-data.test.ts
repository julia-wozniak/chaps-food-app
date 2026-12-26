import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { deleteAccount, exportAccountData } from "./account.functions";
import { clearLocalAccountData, readLocalAccountData } from "./local-account-data";
import { deleteRecipeImport } from "./recipe-import.functions";

type Handler = (args: unknown) => Promise<unknown>;
const run = (fn: unknown, context: unknown, data?: unknown) => (fn as Handler)({ data, context });

/** Storage holding `<user>/<import>/<n>.jpg`; records the order of calls. */
function setup({ photos = 1, removeError = null as unknown, row = null as unknown } = {}) {
  const calls: string[] = [];
  let files = Array.from({ length: photos }, (_, i) => ({ id: `f${i}`, name: `${i}.jpg` }));
  const list = vi.fn(async (path: string, { limit, offset }: { limit: number; offset: number }) => ({
    data: path === "anna" ? (offset ? [] : [{ id: null, name: "import-1" }]) : files.slice(offset, offset + limit),
    error: null,
  }));
  const remove = vi.fn(async (paths: string[]) => {
    calls.push(`remove ${paths.length}`);
    if (!removeError) files = files.filter((f) => !paths.some((p) => p.endsWith(`/${f.name}`)));
    return { error: removeError };
  });
  let pdfs = [{ id: "p1", name: "plan.pdf" }];
  const listPdfs = vi.fn(async () => ({ data: pdfs, error: null }));
  const removePdfs = vi.fn(async (paths: string[]) => {
    calls.push(`remove ${paths.join()}`);
    pdfs = [];
    return { error: null };
  });
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(),
    delete: vi.fn(() => { calls.push("delete import"); return query; }),
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null }),
  };
  const rpc = vi.fn(async (name: string) => { calls.push(name); return { error: null }; });
  return { calls, remove, left: () => files.length, context: { userId: "anna", supabase: { rpc, from: () => query, storage: { from: (bucket: string) => (bucket === "recipe-photos" ? { list, remove } : { list: listPdfs, remove: removePdfs }) } } } };
}

beforeEach(() => vi.clearAllMocks());

describe("deleting an account", () => {
  it("removes every photo and PDF, then the account", async () => {
    const s = setup({ photos: 250 });
    await run(deleteAccount, s.context);
    expect(s.calls).toEqual(["remove 100", "remove 100", "remove 50", "remove anna/plan.pdf", "delete_account"]);
    expect(s.left()).toBe(0);
  });
  it("keeps the account when files could not be removed", async () => {
    const s = setup({ removeError: { message: "offline" } });
    await expect(run(deleteAccount, s.context)).rejects.toThrow("Nie udało się usunąć plików");
    expect(s.calls).not.toContain("delete_account");
  });
});

describe("deleting an import", () => {
  const row = { id: "import-1", storage_path: "anna/plan.pdf", read_started_at: null, provider_batch_id: null };
  it("removes its photos and PDF first", async () => {
    const s = setup({ row });
    await run(deleteRecipeImport, s.context, { id: "import-1" });
    expect(s.calls).toEqual(["remove 1", "remove anna/plan.pdf", "delete import"]);
  });
  it("refuses while the PDF is being read", async () => {
    const s = setup({ row: { ...row, read_started_at: new Date().toISOString() } });
    await expect(run(deleteRecipeImport, s.context, { id: "import-1" })).rejects.toThrow("właśnie odczytywany");
    expect(s.calls).toEqual([]);
  });
  it("refuses an import the caller does not own", async () => {
    const s = setup();
    await expect(run(deleteRecipeImport, s.context, { id: "import-1" })).rejects.toThrow("Nie udało się usunąć importu");
    expect(s.calls).toEqual([]);
  });
});

describe("downloading data", () => {
  it("reads past the API's row limit and only the caller's rows", async () => {
    const owners: unknown[] = [];
    const from = (table: string) => {
      const rows = Array.from({ length: table === "daily_journals" ? 1500 : 1 }, (_, id) => ({ id }));
      const query = {
        select: () => query, order: () => query,
        eq: (_: string, owner: unknown) => { owners.push(owner); return query; },
        range: async (a: number, b: number) => ({ data: rows.slice(a, b + 1), error: null }),
      };
      return query;
    };
    const data = (await run(exportAccountData, { userId: "anna", supabase: { from } })) as { days: unknown[]; profile: unknown };
    expect(data.days).toHaveLength(1500);
    expect(data.profile).toEqual({ id: 0 });
    expect(new Set(owners)).toEqual(new Set(["anna"]));
  });
});

describe("data kept on the device", () => {
  const map = new Map([["fodmap-app-v1:anna", '{"favorites":["sn1"]}'], ["fodmap-app-v1:ben", "{}"], ["chaps-shopping-2026-01-01", "[]"], ["language", "pl"]]);
  const storage = {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null, removeItem: (key: string) => void map.delete(key),
  };
  it("exports and clears one account only", () => {
    expect(readLocalAccountData(storage, "anna")).toEqual({ "fodmap-app-v1": { favorites: ["sn1"] }, "chaps-shopping-2026-01-01": [] });
    clearLocalAccountData(storage, "anna");
    expect([...map.keys()]).toEqual(["fodmap-app-v1:ben", "language"]);
  });
});
