import { findRecipeAnywhere, type MealCategory, type Recipe } from "./diet-data";
import { importedRecipeMeta } from "./imported-recipe-meta";
import type { ImportedRecipe } from "./recipe-import-schema";

/** A day slot may hold a built-in recipe id ("sn1") or an imported one ("pdf:<rowId>"). */
export const IMPORTED_PREFIX = "pdf:";

export type ImportedRow = {
  id: string;
  /** Empty for recipes that did not come from a PDF. */
  import_id: string | null;
  recipe: ImportedRecipe;
};

export function importedEntryId(rowId: string): string {
  return `${IMPORTED_PREFIX}${rowId}`;
}

export function isImportedEntryId(id: string): boolean {
  return id.startsWith(IMPORTED_PREFIX);
}

export function importedRowIdFromEntry(id: string): string {
  return id.slice(IMPORTED_PREFIX.length);
}

/** Nutrition is whatever the PDF printed; missing values stay 0 and are never estimated. */
export function importedRowToRecipe(row: ImportedRow): Recipe {
  const meta = importedRecipeMeta(row.recipe);
  return {
    id: importedEntryId(row.id),
    name: row.recipe.name,
    macros: {
      kcal: meta.kcal ?? 0,
      protein: meta.protein ?? 0,
      fat: meta.fat ?? 0,
      carbs: meta.carbs ?? 0,
    },
    ingredients: row.recipe.ingredients,
    steps: row.recipe.steps,
  };
}

/** Resolves a slot id against built-in recipes and the owner's approved imported recipes. */
export function resolveMealEntry(id: string, rows: ImportedRow[]): Recipe | null {
  if (!id) return null;
  if (isImportedEntryId(id)) {
    const row = rows.find((r) => importedEntryId(r.id) === id);
    return row ? importedRowToRecipe(row) : null;
  }
  return findRecipeAnywhere(id)?.recipe ?? null;
}

/** The slot currently holding this entry, or null when it is not planned yet. */
export function findSlotForEntry(
  selection: Partial<Record<MealCategory, string>>,
  slots: MealCategory[],
  entryId: string,
): MealCategory | null {
  return slots.find((slot) => selection[slot] === entryId) ?? null;
}

const SLOT_PATTERNS: { slot: MealCategory; patterns: RegExp[] }[] = [
  { slot: "ii-sniadanie", patterns: [/(^|\s)(ii|2|drugie)\s*\n?\s*śniadanie/i, /przekąska/i, /deser/i] },
  { slot: "podwieczorek", patterns: [/podwieczorek/i] },
  { slot: "sniadanie", patterns: [/śniadanie/i, /sniadanie/i] },
  { slot: "obiad", patterns: [/obiad/i, /lunch/i, /drugie danie/i] },
  { slot: "kolacja", patterns: [/\bkolacja\b/i, /\bwieczór\b/i, /\bwieczor\b/i] },
];

/** Reads the meal the PDF printed for this dish (e.g. "Śniadanie", "Przekąska"). */
export function inferSlotFromLabel(label: string, slots: MealCategory[]): MealCategory | null {
  const text = label.trim();
  if (!text) return null;
  for (const { slot, patterns } of SLOT_PATTERNS) {
    if (!slots.includes(slot)) continue;
    if (patterns.some((pattern) => pattern.test(text))) return slot;
  }
  return null;
}
