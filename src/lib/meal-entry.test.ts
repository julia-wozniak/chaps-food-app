import { describe, expect, it } from "vitest";
import {
  findSlotForEntry,
  importedEntryId,
  importedRowIdFromEntry,
  importedRowToRecipe,
  inferSlotFromLabel,
  isImportedEntryId,
  resolveMealEntry,
  type ImportedRow,
} from "./meal-entry";
import type { MealCategory } from "./diet-data";

const row: ImportedRow = {
  id: "abc",
  import_id: "imp-1",
  recipe: {
    name: "Bananowe ciasteczka owsiane",
    ingredients: [{ name: "Płatki owsiane", amount: "40 g" }],
    steps: ["Zblenduj i piecz."],
    pages: [1],
    notes: "Przekąska\nPROPOZYCJA 1\n412 kcal | B: 16 g - T: 15 g - W: 57 g",
  },
};

const SLOTS4: MealCategory[] = ["sniadanie", "ii-sniadanie", "obiad", "kolacja"];
const SLOTS5: MealCategory[] = ["sniadanie", "ii-sniadanie", "obiad", "podwieczorek", "kolacja"];

describe("imported recipes as day entries", () => {
  it("namespaces imported ids so they never collide with built-in ones", () => {
    expect(importedEntryId("abc")).toBe("pdf:abc");
    expect(isImportedEntryId("pdf:abc")).toBe(true);
    expect(isImportedEntryId("sn1")).toBe(false);
    expect(importedRowIdFromEntry("pdf:abc")).toBe("abc");
  });

  it("keeps the nutrition the PDF printed", () => {
    const recipe = importedRowToRecipe(row);
    expect(recipe.id).toBe("pdf:abc");
    expect(recipe.name).toBe("Bananowe ciasteczka owsiane");
    expect(recipe.macros).toEqual({ kcal: 412, protein: 16, fat: 15, carbs: 57 });
    expect(recipe.ingredients).toEqual([{ name: "Płatki owsiane", amount: "40 g" }]);
    expect(recipe.steps).toEqual(["Zblenduj i piecz."]);
  });

  it("resolves built-in, imported and unknown slot ids", () => {
    expect(resolveMealEntry("sn1", [row])?.name).toBe("Kanapki z awokado, jajkiem i papryką");
    expect(resolveMealEntry("pdf:abc", [row])?.macros.kcal).toBe(412);
    expect(resolveMealEntry("pdf:missing", [row])).toBeNull();
    expect(resolveMealEntry("", [row])).toBeNull();
  });

  it("reads the meal the PDF printed for the dish", () => {
    expect(inferSlotFromLabel("Śniadanie", SLOTS4)).toBe("sniadanie");
    expect(inferSlotFromLabel("II Śniadanie", SLOTS4)).toBe("ii-sniadanie");
    expect(inferSlotFromLabel("Przekąska", SLOTS4)).toBe("ii-sniadanie");
    expect(inferSlotFromLabel("Obiad", SLOTS4)).toBe("obiad");
    expect(inferSlotFromLabel("Kolacja", SLOTS4)).toBe("kolacja");
    expect(inferSlotFromLabel("Podwieczorek", SLOTS5)).toBe("podwieczorek");
    expect(inferSlotFromLabel("Podwieczorek", SLOTS4)).toBeNull();
    expect(inferSlotFromLabel("Propozycja 1", SLOTS4)).toBeNull();
    expect(inferSlotFromLabel("", SLOTS4)).toBeNull();
  });

  it("finds the slot that already holds an imported dish", () => {
    const selection = { sniadanie: "pdf:abc", obiad: "ob1" };
    expect(findSlotForEntry(selection, SLOTS4, "pdf:abc")).toBe("sniadanie");
    expect(findSlotForEntry(selection, SLOTS4, "pdf:zzz")).toBeNull();
  });
});
