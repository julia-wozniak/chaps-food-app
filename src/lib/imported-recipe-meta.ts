import type { ImportedRecipe } from "./recipe-import-schema";

export type ImportedRecipeMeta = {
  label: string;
  kcal: number | null;
  protein: number | null;
  fat: number | null;
  carbs: number | null;
};

const num = (re: RegExp, text: string) => {
  const m = text.match(re);
  return m ? Number(m[1].replace(",", ".")) : null;
};

/**
 * Reads the meal label and nutrition the PDF printed; never estimates. Older imports have no meal
 * of their own, only a first line in the notes.
 */
export function importedRecipeMeta(recipe: Pick<ImportedRecipe, "notes" | "meal">): ImportedRecipeMeta {
  const notes = recipe.notes ?? "";
  const first = notes.split("\n").map((l) => l.trim()).find((l) => l && !/kcal|propozycja/i.test(l));
  return {
    label: recipe.meal ?? (first && first.length <= 30 ? first : ""),
    kcal: num(/(\d+(?:[.,]\d+)?)\s*kcal/i, notes),
    protein: num(/\bB\s*:\s*(\d+(?:[.,]\d+)?)/, notes),
    fat: num(/\bT\s*:\s*(\d+(?:[.,]\d+)?)/, notes),
    carbs: num(/\bW\s*:\s*(\d+(?:[.,]\d+)?)/, notes),
  };
}
