import { describe, expect, it } from "vitest";
import { buildRecipePhotoPrompt, photoRecipeHash } from "./recipe-photo";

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