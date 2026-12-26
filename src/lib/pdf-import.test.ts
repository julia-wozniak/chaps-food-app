import { describe, expect, it } from "vitest";
import { amountsNotInPdf, mergeRecipes, planParts, withNeighbours } from "./pdf-import";
import type { ImportedRecipe } from "./recipe-import-schema";

const recipe = (name: string, pages: number[], extra: Partial<ImportedRecipe> = {}): ImportedRecipe =>
  ({ name, pages, ingredients: [], steps: [], notes: "", ...extra });
const names = (recipes: ImportedRecipe[]) => recipes.map((r) => r.name);

describe("reading a document in parts", () => {
  it("covers every page exactly once, at most five at a time", () => {
    for (let count = 1; count <= 50; count++) {
      const parts = planParts(count);
      expect(parts.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, i) => from + i)))
        .toEqual(Array.from({ length: count }, (_, i) => i + 1));
      expect(Math.max(...parts.map(({ from, to }) => to - from + 1))).toBeLessThanOrEqual(5);
    }
  });
  it("adds one page on each side, inside the document", () => {
    expect(withNeighbours({ from: 1, to: 4 }, 13)).toEqual({ from: 1, to: 5 });
    expect(withNeighbours({ from: 5, to: 8 }, 13)).toEqual({ from: 4, to: 9 });
    expect(withNeighbours({ from: 9, to: 13 }, 13)).toEqual({ from: 8, to: 13 });
  });
});

describe("putting the parts together", () => {
  it("keeps document order and one copy of a recipe two parts saw", () => {
    const merged = mergeRecipes([], [
      { from: 5, to: 8, recipes: [recipe("Zupa", [5, 6]), recipe("Ryba", [8, 9])] },
      { from: 1, to: 4, recipes: [recipe("Owsianka", [1]), recipe("zupa ", [5])] },
    ]);
    expect(names(merged)).toEqual(["Owsianka", "Zupa", "Ryba"]);
    expect(merged[1]?.pages).toEqual([5, 6]);
  });
  it("keeps a recipe only the neighbouring part noticed", () => {
    expect(names(mergeRecipes([], [{ from: 1, to: 4, recipes: [recipe("Zupa", [5])] }, { from: 5, to: 8, recipes: [] }]))).toEqual(["Zupa"]);
  });
  it("keeps repeated recipes that the document itself repeats", () => {
    expect(mergeRecipes([], [{ from: 1, to: 4, recipes: [recipe("Owsianka", [1]), recipe("Owsianka", [1])] }])).toHaveLength(2);
  });
  it("never replaces a corrected recipe with a new reading", () => {
    const corrected = recipe("Zupa", [5], { id: "mine", notes: "poprawione" });
    const merged = mergeRecipes([corrected, recipe("Deser", [9])], [{ from: 5, to: 8, recipes: [recipe("Zupa", [5]), recipe("Ryba", [6])] }]);
    expect(names(merged)).toEqual(["Zupa", "Ryba", "Deser"]);
    expect(merged[0]).toBe(corrected);
  });
});

describe("checking amounts against the PDF text", () => {
  const page = "Owsianka z borówkami. Płatki owsiane 40 g (4 łyżki), mleko 2 00 ml, sól do smaku";
  const check = (amount: string, texts = [page], pages = [1]) =>
    amountsNotInPdf(recipe("Owsianka", pages, { ingredients: [{ name: "x", amount }] }), texts).map((i) => i.amount);
  it("points out a number the page doesn't have", () => {
    expect(check("45 g")).toEqual(["45 g"]);
    expect(check("40 g (5 łyżek)")).toEqual(["40 g (5 łyżek)"]);
  });
  it("accepts amounts as printed, split by the PDF, or without a number", () => {
    for (const amount of ["40 g (4 łyżki)", "200 ml", "do smaku", ""]) expect(check(amount), amount).toEqual([]);
  });
  it("stays silent about scans and unknown pages", () => {
    expect(check("45 g", [""])).toEqual([]);
    expect(check("45 g", [page], [2])).toEqual([]);
    expect(check("45 g", [page], [])).toEqual([]);
  });
});
