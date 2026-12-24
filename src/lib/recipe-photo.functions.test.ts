import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { acceptRecipePhoto, generateRecipePhoto } from "./recipe-photo.functions";
import { photoRecipeHash } from "./recipe-photo";
vi.mock("./fal-photo.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./fal-photo.server")>();
  return { ...actual, generateFalPhoto: vi.fn() };
});
import { generateFalPhoto, FalPhotoError } from "./fal-photo.server";
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

const recipe = { name: "Owsianka", ingredients: [{ name: "Płatki", amount: "40 g" }], steps: ["Gotuj."], pages: [1], notes: "" };
const requestId = "81a304f1-ff12-454c-9a51-b0146023930a";
function context(jobs: unknown[]) {
  const eq = vi.fn().mockReturnThis();
  const from = vi.fn((table: string) => ({ select: vi.fn().mockReturnThis(), eq,
    single: () => Promise.resolve({ data: { id: "import", status: "review", result: { recipes: [recipe], warnings: [] } }, error: null }),
    then: (resolve: (result: unknown) => unknown) => resolve({ data: jobs, error: null }),
  }));
  return { userId: "owner", supabase: { from, rpc: vi.fn().mockResolvedValue({ data: "ok", error: null }) }, eq };
}
const handler = generateRecipePhoto as unknown as (args: unknown) => Promise<unknown>;
describe("paid photo protection", () => {
  it("does not replay an unresolved generation", async () => {
    const ctx = context([{ id: "job", status: "unknown", request_id: "other" }]);
    await expect(handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: true }, context: ctx })).rejects.toThrow("niepotwierdzony");
    expect(ctx.eq).toHaveBeenCalledWith("owner_id", "owner");
  });
  it("deduplicates the same request before any inference", async () => {
    const ctx = context([{ id: "job", status: "ready", request_id: requestId }]);
    expect(await handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: true }, context: ctx })).toEqual({ id: "job" });
  });
  it("requires explicit regeneration for an existing photo", async () => {
    const ctx = context([{ id: "job", status: "ready", request_id: "other" }]);
    await expect(handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: false }, context: ctx })).rejects.toThrow("Zdjęcie już istnieje");
  });
  it("rejects recipe changes not saved to the owner's import", async () => {
    const ctx = context([]);
    await expect(handler({ data: { importId: "import", recipe: { ...recipe, name: "Inne danie" }, requestId, consent: true, regenerate: false }, context: ctx })).rejects.toThrow("Zapisz zmiany");
    expect(await photoRecipeHash(recipe)).toHaveLength(64);
  });
  it.each([["user_limit", "limit zdjęć"], ["global_limit", "wszystkich kont"], [null, "Nie udało się sprawdzić"]])(
    "sends nothing to Fal.ai when the usage check returns %s", async (answer, message) => {
      vi.stubEnv("FAL_KEY", "test-only-credential");
      const ctx = context([]);
      ctx.supabase.rpc.mockResolvedValue({ data: answer, error: answer ? null : { code: "PGRST202" } } as never);
      await expect(handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: false }, context: ctx })).rejects.toThrow(message);
      expect(ctx.supabase.rpc).toHaveBeenCalledWith("claim_ai_usage", { p_kind: "photo" });
      expect(generateFalPhoto).not.toHaveBeenCalled();
    },
  );
  it("accepts only a ready photo owned by the caller", async () => {
    const query = { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: { id: "photo" }, error: null }) };
    const accept = acceptRecipePhoto as unknown as (args: unknown) => Promise<unknown>;
    await accept({ data: { id: "photo" }, context: { userId: "owner", supabase: { from: () => query } } });
    expect(query.eq).toHaveBeenCalledWith("owner_id", "owner");
    expect(query.eq).toHaveBeenCalledWith("status", "ready");
    expect(query.update).toHaveBeenCalledWith({ accepted: true });
  });
  it("uploads Fal.ai output into the owner's private path without approving it automatically", async () => {
    vi.stubEnv("FAL_KEY", "test-only-credential");
    const ctx = context([]);
    const insert = vi.fn().mockReturnThis();
    const update = vi.fn().mockReturnThis();
    const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), insert, update,
      single: vi.fn().mockResolvedValue({ data: { id: "photo-job" }, error: null }),
      then: (resolve: (result: unknown) => unknown) => resolve({ data: [], error: null }),
    };
    const originalFrom = ctx.supabase.from;
    ctx.supabase.from = vi.fn((table: string) => table === "recipe_pdf_imports" ? originalFrom(table) : query);
    const bytes = new Uint8Array([255, 216, 255]);
    vi.mocked(generateFalPhoto).mockResolvedValue({ bytes, contentType: "image/jpeg", extension: "jpg" });
    const upload = vi.fn().mockResolvedValue({ error: null });
    const storageFrom = vi.fn(() => ({ upload }));
    const fullContext = { ...ctx, supabase: { ...ctx.supabase, storage: { from: storageFrom } } };
    await expect(handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: false }, context: fullContext })).resolves.toEqual({ id: "photo-job" });
    expect(generateFalPhoto).toHaveBeenCalledTimes(1);
    expect(storageFrom).toHaveBeenCalledWith("recipe-photos");
    expect(upload).toHaveBeenCalledWith("owner/import/photo-job.jpg", bytes, { contentType: "image/jpeg", upsert: false });
    expect(update).toHaveBeenCalledWith({ status: "ready", storage_path: "owner/import/photo-job.jpg" });
    expect(query.eq).toHaveBeenCalledWith("owner_id", "owner");
  });
  it.each([[new Error("Timeout"), "unknown"], [new FalPhotoError("Saldo Fal.ai", false), "failed"]])(
    "persists the paid outcome of a Fal.ai failure", async (failure, status) => {
      vi.stubEnv("FAL_KEY", "test-only-credential");
      const ctx = context([]);
      const update = vi.fn().mockReturnThis();
      const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(), update,
        single: vi.fn().mockResolvedValue({ data: { id: "photo-job" }, error: null }),
        then: (resolve: (result: unknown) => unknown) => resolve({ data: [], error: null }),
      };
      const originalFrom = ctx.supabase.from;
      ctx.supabase.from = vi.fn((table: string) => table === "recipe_pdf_imports" ? originalFrom(table) : query);
      vi.mocked(generateFalPhoto).mockRejectedValue(failure);
      await expect(handler({ data: { importId: "import", recipe, requestId, consent: true, regenerate: false }, context: ctx })).rejects.toThrow();
      expect(update).toHaveBeenCalledWith(expect.objectContaining({ status }));
      expect(generateFalPhoto).toHaveBeenCalledTimes(1);
    },
  );
});