import { describe, expect, it } from "vitest";
import { recipeExtractionSchema, validatePdfHeader } from "./recipe-import-schema";

describe("faithful recipe extraction", () => {
  it("preserves original ingredient amounts and instructions without conversion", () => {
    const source = { recipes: [{ name: "Owsianka", ingredients: [{ name: "Płatki owsiane", amount: "40 g (4 łyżki)" }], steps: ["Gotuj 5 minut. Nie odcedzaj."], pages: [1], notes: "" }], warnings: [] };
    expect(recipeExtractionSchema.parse(source).recipes[0]?.ingredients[0]?.amount).toBe("40 g (4 łyżki)");
    expect(recipeExtractionSchema.parse(source).recipes[0]?.steps).toEqual(["Gotuj 5 minut. Nie odcedzaj."]);
  });
  it("leaves missing amounts unknown rather than inventing a quantity", () => {
    const result = recipeExtractionSchema.parse({ recipes: [{ name: "Sałatka", ingredients: [{ name: "Sól", amount: "" }], steps: [], pages: [1], notes: "" }], warnings: ["Brak instrukcji"] });
    expect(result.recipes[0]?.ingredients[0]?.amount).toBe("");
  });
  it("rejects non-PDF data before inference", () => {
    expect(() => validatePdfHeader(new TextEncoder().encode("not a PDF"))).toThrow();
    expect(() => validatePdfHeader(new TextEncoder().encode("%PDF-1.7"))).not.toThrow();
  });
});