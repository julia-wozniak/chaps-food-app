import { describe, expect, it } from "vitest";
import { importedRecipeMeta } from "./imported-recipe-meta";

describe("importedRecipeMeta", () => {
  it("reads label, kcal and macros printed in the PDF", () => {
    expect(importedRecipeMeta({ notes: "Śniadanie\nPROPOZYCJA 1\n418 kcal | B: 20 g - T: 14 g - W: 57 g" })).toEqual({
      label: "Śniadanie", kcal: 418, protein: 20, fat: 14, carbs: 57,
    });
  });
  it("does not invent values when the PDF has none", () => {
    expect(importedRecipeMeta({ notes: "" })).toEqual({ label: "", kcal: null, protein: null, fat: null, carbs: null });
  });
});
