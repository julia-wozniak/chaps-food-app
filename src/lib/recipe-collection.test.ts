import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { listApprovedRecipes, saveRecipeImport } from "./recipe-import.functions";

const recipe = { name: "Owsianka", ingredients: [{ name: "Płatki owsiane", amount: "40 g (4 łyżki)" }], steps: ["Gotuj 5 minut. Nie odcedzaj."], pages: [1], notes: "1 porcja" };

describe("private approved recipe collection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads only the caller's collection and preserves original amounts and instructions", async () => {
    const query = {
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      then: (resolve: (value: unknown) => unknown) => resolve({ data: [{ id: "recipe-1", import_id: "import-1", content: recipe }], error: null }),
    };
    const handler = listApprovedRecipes as unknown as (args: unknown) => Promise<{ recipe: typeof recipe }[]>;
    const result = await handler({ context: { userId: "owner-1", supabase: { from: () => query } } });
    expect(query.eq).toHaveBeenCalledWith("owner_id", "owner-1");
    expect(result[0]?.recipe.ingredients[0]?.amount).toBe("40 g (4 łyżki)");
    expect(result[0]?.recipe.steps).toEqual(["Gotuj 5 minut. Nie odcedzaj."]);
  });

  it("approves the caller's reviewed import without rewriting source recipe data", async () => {
    const query = {
      update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { result: { recipes: [recipe], warnings: [] }, read_started_at: null }, error: null }),
      single: vi.fn().mockResolvedValue({ data: { id: "import-1" }, error: null }),
    };
    const handler = saveRecipeImport as unknown as (args: unknown) => Promise<unknown>;
    const result = { recipes: [recipe], warnings: [] };
    await handler({ data: { id: "import-1", result, removed: [], approve: true }, context: { userId: "owner-1", supabase: { from: () => query } } });
    expect(query.eq).toHaveBeenCalledWith("owner_id", "owner-1");
    expect(query.update).toHaveBeenCalledWith({ result, status: "saved" });
    expect(query.in).toHaveBeenCalledWith("status", ["review", "saved"]);
  });
});