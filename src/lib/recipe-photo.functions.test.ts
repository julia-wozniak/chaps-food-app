import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
let background: Promise<unknown>[] = [];
vi.mock("./background.server", () => ({ runInBackground: (work: Promise<unknown>) => { background.push(work); } }));
vi.mock("./fal-photo.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./fal-photo.server")>()), orderFalPhoto: vi.fn(), collectFalPhoto: vi.fn(),
}));
import { collectFalPhoto, FalPhotoError, orderFalPhoto } from "./fal-photo.server";
import { photoRecipeHash } from "./recipe-photo";
import { acceptRecipePhoto, collectRecipePhotos, orderRecipePhotos, rejectRecipePhoto } from "./recipe-photo.functions";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const recipe = (name: string) => ({ name, ingredients: [{ name: "Płatki", amount: "40 g" }], steps: ["Gotuj."], pages: [1], notes: "" });
const jpeg = new Uint8Array([255, 216, 255]);

/** Tables in memory with the filters these functions use, and the database's one-unfinished-photo rule. */
function database(jobs: Row[] = [], recipes: Row[] = []) {
  const tables: Record<string, Row[]> = { recipes, recipe_photo_jobs: jobs };
  const files = new Map<string, Uint8Array>();
  const from = (name: string) => {
    let found = [...tables[name]!];
    let change: Row | undefined;
    let error: { code: string } | null = null;
    const run = () => {
      if (change) for (const row of found) Object.assign(row, change);
      return { data: error ? null : found.map((row) => ({ ...row })), error };
    };
    const one = () => { const { data } = run(); return { data: data?.[0] ?? null, error: error ?? (data?.length ? null : { code: "PGRST116" }) }; };
    const query = {
      select: () => query, order: () => query,
      eq: (k: string, v: unknown) => { found = found.filter((r) => r[k] === v); return query; },
      in: (k: string, v: unknown[]) => { found = found.filter((r) => v.includes(r[k])); return query; },
      lt: (k: string, v: string) => { found = found.filter((r) => r[k] < v); return query; },
      update: (values: Row) => { change = values; return query; },
      insert: (values: Row) => {
        const row: Row = { id: crypto.randomUUID(), status: "processing", accepted: false, storage_path: null, error_message: null, provider_request_id: null, created_at: new Date().toISOString(), ...values };
        if (tables[name]!.some((r) => r.status === "processing" && r.import_id === row["import_id"] && r.recipe_hash === row["recipe_hash"])) error = { code: "23505" };
        else tables[name]!.push(row);
        found = error ? [] : [row];
        return query;
      },
      single: async () => one(), maybeSingle: async () => ({ ...one(), error: null }),
      then: (resolve: (result: unknown) => unknown) => resolve(run()),
    };
    return query;
  };
  const storage = { from: () => ({
    upload: async (path: string, bytes: Uint8Array) => files.has(path) ? { error: { message: "The resource already exists" } } : (files.set(path, bytes), { error: null }),
    remove: async (paths: string[]) => { paths.forEach((path) => files.delete(path)); return { error: null }; },
  }) };
  const rpc = vi.fn().mockResolvedValue({ data: "ok", error: null });
  return { jobs, files, rpc, context: { userId: "owner", supabase: { from, storage, rpc } } };
}
const own = (id: string, name = id) => ({ id, owner_id: "owner", import_id: "import", content: recipe(name) });
type Handler = (args: unknown) => Promise<Row>;
const order = (db: ReturnType<typeof database>, recipeIds: string[], again = false) =>
  (orderRecipePhotos as unknown as Handler)({ data: { recipeIds, consent: true, again }, context: db.context });
const settle = async () => { await Promise.all(background); background = []; };

beforeEach(() => {
  vi.stubEnv("FAL_KEY", "test-only");
  vi.spyOn(console, "error").mockImplementation(() => {});
  let n = 0;
  vi.mocked(orderFalPhoto).mockImplementation(async () => `order-${n++}`);
  vi.mocked(collectFalPhoto).mockResolvedValue(jpeg);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.useRealTimers(); background = []; });

describe("ordering photos", () => {
  it("answers at once and saves the photos in the background, waiting for the person's approval", async () => {
    let finish = () => {};
    vi.mocked(collectFalPhoto).mockImplementation(() => new Promise((resolve) => { finish = () => resolve(jpeg); }));
    const db = database([], [own("a")]);
    expect(await order(db, ["a"])).toEqual({ ordered: 1, problem: null });
    expect(db.jobs[0]).toMatchObject({ status: "processing", provider_request_id: "order-0", owner_id: "owner" });
    finish();
    await settle();
    const path = `owner/import/${db.jobs[0]!["id"]}.jpg`;
    expect(db.jobs[0]).toMatchObject({ status: "ready", accepted: false, storage_path: path });
    expect(db.files.get(path)).toEqual(jpeg);
  });
  it("orders only the caller's own recipes", async () => {
    const db = database([], [own("a"), { ...own("b"), owner_id: "someone" }]);
    expect((await order(db, ["a", "b"])).ordered).toBe(1);
  });
  it("skips recipes that have a photo or are waiting for one, unless a new photo is asked for", async () => {
    const hash = await photoRecipeHash(recipe("a"));
    const job = (status: string) => ({ id: status, owner_id: "owner", import_id: "import", recipe_hash: hash, status });
    expect((await order(database([job("ready")], [own("a")]), ["a"])).ordered).toBe(0);
    expect((await order(database([job("processing")], [own("a")]), ["a"], true)).ordered).toBe(0);
    expect((await order(database([job("ready")], [own("a")]), ["a"], true)).ordered).toBe(1);
    expect(orderFalPhoto).toHaveBeenCalledTimes(1);
  });
  it("pays once when the same order is sent twice at the same moment", async () => {
    vi.mocked(collectFalPhoto).mockReturnValue(new Promise(() => {}));
    const db = database([], [own("a")]);
    await Promise.all([order(db, ["a"]), order(db, ["a"])]);
    expect(orderFalPhoto).toHaveBeenCalledTimes(1);
  });
  it.each([["user_limit", "limit zdjęć"], ["global_limit", "wszystkich kont"], [null, "Nie udało się sprawdzić"]])(
    "sends nothing to Fal.ai when the usage check returns %s", async (data, message) => {
      const db = database([], [own("a"), own("b")]);
      db.rpc.mockResolvedValue({ data, error: data ? null : { code: "PGRST202" } });
      const result = await order(db, ["a", "b"]);
      expect(result["ordered"]).toBe(0);
      expect(result["problem"]).toContain(message);
      expect(orderFalPhoto).not.toHaveBeenCalled();
      expect(db.jobs).toEqual([]);
    },
  );
  it("keeps the photos already ordered when the daily limit ends the batch", async () => {
    const db = database([], ["a", "b", "c", "d", "e", "f"].map((id) => own(id)));
    let left = 3;
    db.rpc.mockImplementation(async () => ({ data: left-- > 0 ? "ok" : "user_limit", error: null }));
    expect(await order(db, ["a", "b", "c", "d", "e", "f"])).toEqual({ ordered: 3, problem: expect.stringContaining("limit zdjęć") });
    await settle();
    expect(db.jobs.map((job) => job["status"])).toEqual(["ready", "ready", "ready"]);
  });
  it("stops the batch when Fal.ai has no funds, but not when it refuses one dish", async () => {
    const many = Array.from({ length: 12 }, (_, i) => own(`r${i}`));
    vi.mocked(orderFalPhoto).mockRejectedValue(new FalPhotoError("Niedostępne.", true));
    const broke = database([], [...many]);
    expect(await order(broke, many.map((r) => r.id))).toEqual({ ordered: 0, problem: "Niedostępne." });
    expect(broke.jobs.length).toBeLessThanOrEqual(4);
    expect(broke.jobs.every((job) => job["status"] === "failed")).toBe(true);
    vi.mocked(orderFalPhoto).mockReset().mockResolvedValue("order-ok").mockRejectedValueOnce(new FalPhotoError("Odrzucone."));
    expect(await order(database([], [...many]), many.map((r) => r.id))).toEqual({ ordered: 11, problem: "Odrzucone." });
  });
});

describe("photos left by a stopped server", () => {
  const collect = (db: ReturnType<typeof database>) => (collectRecipePhotos as unknown as Handler)({ context: db.context });
  const old = (id: string, more: Row = {}) => ({ id, owner_id: "owner", import_id: "import", recipe_hash: id, status: "processing", accepted: false,
    storage_path: null, provider_request_id: `order-${id}`, created_at: new Date(Date.now() - 10 * 60_000).toISOString(), ...more });
  it("collects them on the next visit and leaves fresh ones to the server still working", async () => {
    const db = database([old("a"), old("b", { created_at: new Date().toISOString() }), old("c", { owner_id: "someone" })]);
    expect(await collect(db)).toEqual({ left: 0 });
    expect(db.jobs.map((job) => job["status"])).toEqual(["ready", "processing", "processing"]);
    expect(orderFalPhoto).not.toHaveBeenCalled();
  });
  it("gives up on orders without an id or expired at Fal.ai, so they can be ordered again", async () => {
    vi.mocked(collectFalPhoto).mockRejectedValue(new FalPhotoError("Nie odebrano."));
    const db = database([old("a", { provider_request_id: null }), old("b")]);
    await collect(db);
    expect(db.jobs.map((job) => [job["status"], Boolean(job["error_message"])])).toEqual([["failed", true], ["failed", true]]);
  });
  it("keeps waiting after a passing connection problem", async () => {
    vi.mocked(collectFalPhoto).mockRejectedValue(new Error("network"));
    const db = database([old("a")]);
    expect(await collect(db)).toEqual({ left: 1 });
    expect(db.jobs[0]!["status"]).toBe("processing");
  });
  it("leaves no private file behind when the meal plan was deleted meanwhile", async () => {
    const db = database([old("a")]);
    vi.mocked(collectFalPhoto).mockImplementation(async () => { db.jobs.length = 0; return jpeg; });
    await collect(db);
    expect(db.files.size).toBe(0);
  });
});

describe("the person's decision", () => {
  const ready = (more: Row = {}) => ({ id: "photo", owner_id: "owner", status: "ready", accepted: false, storage_path: "owner/import/photo.jpg", ...more });
  const decide = (action: unknown, db: ReturnType<typeof database>) => (action as Handler)({ data: { id: "photo" }, context: db.context });
  it("accepts only a ready photo owned by the caller", async () => {
    const db = database([ready()]);
    await decide(acceptRecipePhoto, db);
    expect(db.jobs[0]!["accepted"]).toBe(true);
    await expect(decide(acceptRecipePhoto, database([ready({ owner_id: "someone" })]))).rejects.toThrow();
    await expect(decide(acceptRecipePhoto, database([ready({ status: "processing" })]))).rejects.toThrow();
  });
  it("deletes a rejected photo's file, but never an accepted or someone else's photo", async () => {
    const db = database([ready()]);
    db.files.set("owner/import/photo.jpg", jpeg);
    await decide(rejectRecipePhoto, db);
    expect(db.files.size).toBe(0);
    expect(db.jobs[0]).toMatchObject({ status: "failed", storage_path: null });
    await expect(decide(rejectRecipePhoto, database([ready({ accepted: true })]))).rejects.toThrow();
    await expect(decide(rejectRecipePhoto, database([ready({ owner_id: "someone" })]))).rejects.toThrow();
  });
});
