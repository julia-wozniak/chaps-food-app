import { describe, expect, it } from "vitest";
import { buildRecipePhotoPrompt, photoRecipeHash, recipePhotoState } from "./recipe-photo";

const recipe = { name: "Owsianka", ingredients: [{ name: "Płatki", amount: "40 g" }], steps: ["Gotuj 5 minut."], pages: [1], notes: "1 porcja" };

describe("recipe photo identity", () => {
  it("keeps recipe quantities and instructions unchanged when preparing photo data", () => {
    const before = structuredClone(recipe);
    buildRecipePhotoPrompt(recipe);
    expect(recipe).toEqual(before);
    expect(recipe.ingredients[0]?.amount).toBe("40 g");
    expect(recipe.steps).toEqual(["Gotuj 5 minut."]);
  });
  it("cannot reuse a photo after ingredients change", async () => {
    expect(await photoRecipeHash(recipe)).not.toBe(await photoRecipeHash({ ...recipe, ingredients: [{ name: "Ryż", amount: "40 g" }] }));
  });
  it("cannot reuse a photo after preparation changes", async () => {
    expect(await photoRecipeHash(recipe)).not.toBe(await photoRecipeHash({ ...recipe, steps: ["Piecz 20 minut."] }));
  });
  it("preserves image identity when only source pagination changes", async () => {
    expect(await photoRecipeHash(recipe)).toBe(await photoRecipeHash({ ...recipe, pages: [4] }));
  });
});

describe("photo prompt", () => {
  it("names the ingredients without brands and includes no notes, amounts or pages", () => {
    const prompt = buildRecipePhotoPrompt({ ...recipe, ingredients: [{ name: "Białko wegańskie (MARKA)", amount: "15 g" }] });
    expect(prompt).toContain("Its only ingredients are: Białko wegańskie. ");
    expect(prompt).toContain("Gotuj 5 minut.");
    for (const text of ["MARKA", "15 g", "1 porcja"]) expect(prompt).not.toContain(text);
  });
});

describe("photo state", () => {
  const job = (status: string, accepted = false, more = {}) =>
    ({ import_id: "i", recipe_hash: "h", status, accepted, error_message: null as string | null, ...more });
  const state = (...jobs: ReturnType<typeof job>[]) => recipePhotoState(jobs, "i", "h");
  it("keeps showing the accepted photo while a newer one waits for approval", () => {
    const accepted = job("ready", true);
    const newer = job("ready");
    expect(state(newer, accepted)).toMatchObject({ state: "waiting", waiting: newer, accepted });
    expect(state(job("processing"), accepted)).toMatchObject({ state: "processing", accepted });
    expect(state(job("failed"), accepted)).toMatchObject({ state: "accepted", accepted });
  });
  it("shows only the last failure and ignores photos of other recipes", () => {
    expect(state(job("failed", false, { error_message: "x" }))).toMatchObject({ state: "missing", error: "x" });
    expect(state(job("ready", true), job("failed", false, { error_message: "x" })).error).toBeNull();
    expect(state(job("ready", true, { recipe_hash: "other" }), job("ready", true, { import_id: "other" })).state).toBe("missing");
    expect(recipePhotoState([job("ready", true)], "i", undefined).state).toBe("missing");
  });
});
