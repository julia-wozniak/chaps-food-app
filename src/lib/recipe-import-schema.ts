import { z } from "zod";

export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 50;

export const importedRecipeSchema = z.object({
  /** Given by the server, never by the AI. Meal plans refer to it, so edits must keep it. */
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(500),
  ingredients: z.array(z.object({ name: z.string().max(1000), amount: z.string().max(500) })).max(200),
  steps: z.array(z.string().max(15000)).max(200),
  pages: z.array(z.number().int().min(1).max(MAX_PDF_PAGES)),
  notes: z.string().max(10000),
});
export const recipeExtractionSchema = z.object({
  recipes: z.array(importedRecipeSchema).max(500),
  warnings: z.array(z.string().max(3000)).max(200),
});
export type RecipeExtraction = z.infer<typeof recipeExtractionSchema>;
export type ImportedRecipe = z.infer<typeof importedRecipeSchema>;

export function validatePdfHeader(bytes: Uint8Array) {
  if (bytes.length === 0 || bytes.length > MAX_PDF_BYTES) throw new Error("PDF musi mieć od 1 bajta do 20 MB.");
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-")) throw new Error("Wybrany plik nie jest dokumentem PDF.");
}

export const extractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["recipes", "warnings"],
  properties: {
    recipes: { type: "array", items: {
      type: "object", additionalProperties: false,
      required: ["name", "ingredients", "steps", "pages", "notes"],
      properties: {
        name: { type: "string" },
        ingredients: { type: "array", items: {
          type: "object", additionalProperties: false, required: ["name", "amount"],
          properties: { name: { type: "string" }, amount: { type: "string" } },
        } },
        steps: { type: "array", items: { type: "string" } },
        pages: { type: "array", items: { type: "integer" } },
        notes: { type: "string" },
      },
    } },
    warnings: { type: "array", items: { type: "string" } },
  },
};