import {
  MEAL_ORDER,
  RECIPES,
  findRecipeAnywhere,
  sourceFor,
  type MealCategory,
  type Recipe,
} from "./diet-data";
import { importedRecipeMeta } from "./imported-recipe-meta";
import {
  importedEntryId,
  importedRowToRecipe,
  inferSlotFromLabel,
  isImportedEntryId,
  type ImportedRow,
} from "./meal-entry";

/** One dish, built in or from the user's PDF, as every screen shows it. */
export type CookbookEntry = {
  recipe: Recipe;
  /** The meal the PDF or the catalogue gives. Null when the PDF doesn't say. */
  meal: MealCategory | null;
  /** Set for recipes from the user's own collection. */
  row?: ImportedRow;
};

const fromRow = (row: ImportedRow): CookbookEntry => ({
  recipe: importedRowToRecipe(row),
  meal: inferSlotFromLabel(importedRecipeMeta(row.recipe).label, MEAL_ORDER),
  row,
});

/** The user's own recipes first, then the built-in ones. */
export function cookbookEntries(rows: ImportedRow[]): CookbookEntry[] {
  return [
    ...rows.map(fromRow),
    ...MEAL_ORDER.flatMap((meal) => RECIPES[meal].map((recipe) => ({ recipe, meal }))),
  ];
}

export function findEntry(id: string, rows: ImportedRow[]): CookbookEntry | null {
  if (isImportedEntryId(id)) {
    const row = rows.find((r) => importedEntryId(r.id) === id);
    return row ? fromRow(row) : null;
  }
  const found = findRecipeAnywhere(id);
  return found && { recipe: found.recipe, meal: found.category };
}

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export const QUICK_MINUTES = 15;

export type CookbookFilter = {
  q?: string;
  meal?: MealCategory;
  favorites?: string[];
  quick?: boolean;
  own?: boolean;
};

/** Every typed word must appear in the name or the ingredients, so "ryż łosoś" finds dishes with both. */
export function filterCookbook(entries: CookbookEntry[], filter: CookbookFilter): CookbookEntry[] {
  const words = fold(filter.q ?? "")
    .split(/[\s,]+/)
    .filter(Boolean);
  return entries.filter(({ recipe, meal, row }) => {
    if (filter.meal && meal !== filter.meal) return false;
    if (filter.favorites && !filter.favorites.includes(recipe.id)) return false;
    if (filter.quick && !(recipe.time && recipe.time <= QUICK_MINUTES)) return false;
    if (filter.own && !row) return false;
    const text = fold([recipe.name, ...recipe.ingredients.map((i) => i.name)].join(" "));
    return words.every((word) => text.includes(word));
  });
}

/**
 * The least work for one meal: shortest time when the recipe gives it, then fewest steps, then
 * fewest ingredients. With recipes from a PDF for this meal, only those are used.
 */
export function simplestFor(meal: MealCategory, rows: ImportedRow[], count = 3): CookbookEntry[] {
  const wanted = sourceFor(meal);
  const all = cookbookEntries(rows).filter(
    (e) => e.meal === wanted && e.recipe.steps.length > 0,
  );
  const own = all.filter((e) => e.row);
  return (own.length ? own : all)
    .sort(
      (a, b) =>
        (a.recipe.time ?? 0) - (b.recipe.time ?? 0) ||
        a.recipe.steps.length - b.recipe.steps.length ||
        a.recipe.ingredients.length - b.recipe.ingredients.length,
    )
    .slice(0, count);
}

/** The hour after which a meal no longer leads the screen, even when it wasn't marked as eaten. */
const MEAL_ENDS: Record<MealCategory, number> = {
  sniadanie: 11,
  "ii-sniadanie": 13,
  obiad: 17,
  podwieczorek: 18,
  kolacja: 24,
};

/** The meal to show first, or null when all are eaten. Without an hour (another day) it's the first uneaten one. */
export function nextMeal(
  slots: MealCategory[],
  eaten: Partial<Record<MealCategory, boolean>>,
  hour: number | null,
): MealCategory | null {
  const left = slots.filter((slot) => !eaten[slot]);
  return left.find((slot) => hour === null || hour < MEAL_ENDS[slot]) ?? left.at(-1) ?? null;
}

/** What the PDF says about the dish besides its label, proposal number and nutrition. */
export function recipeComment(notes: string): string {
  const { label } = importedRecipeMeta({ notes });
  return notes
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && line !== label && !/^propozycja\s*\d*$|^komentarz do przepisu$|\d\s*kcal/i.test(line))
    .join("\n");
}
