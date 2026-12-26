import type { ImportedRecipe, ImportPart } from "./recipe-import-schema";

/** Private bucket; files are "<user>/<file>.pdf". */
export const PDF_BUCKET = "meal-plan-pdfs";

/** Shown before every read. Rounded up from Claude Opus 5.5 at the half-price batch rate. */
export const PDF_PAGE_PRICE_USD = 0.05;

const MAX_PART_PAGES = 5;

export type PageRange = Pick<ImportPart, "from" | "to">;

/** Splits a document into even groups of pages, so one failed group doesn't cost the others. */
export function planParts(pageCount: number): PageRange[] {
  const count = Math.ceil(pageCount / MAX_PART_PAGES);
  return Array.from({ length: count }, (_, i) => ({
    from: Math.floor((i * pageCount) / count) + 1,
    to: Math.floor(((i + 1) * pageCount) / count),
  }));
}

/** One page more on each side: a heading before the first recipe, the end of the last one. */
export function withNeighbours(part: PageRange, pageCount: number): PageRange {
  return { from: Math.max(1, part.from - 1), to: Math.min(pageCount, part.to + 1) };
}

const key = (name: string) => name.toLocaleLowerCase("pl").replace(/\s+/g, " ").trim();
const sameRecipe = (a: ImportedRecipe, b: ImportedRecipe) =>
  key(a.name) === key(b.name) && a.pages.some((page) => b.pages.includes(page));
const firstPage = (recipe: ImportedRecipe) => Math.min(...recipe.pages);

/**
 * Puts the recipes of all parts in document order. Neighbouring parts see each other's edge pages,
 * so a recipe that starts outside its part is kept only when no one else found it.
 */
export function mergeRecipes(
  existing: ImportedRecipe[],
  found: (PageRange & { recipes: ImportedRecipe[] })[],
): ImportedRecipe[] {
  const merged = [...existing];
  const outside: ImportedRecipe[] = [];
  for (const part of found)
    for (const recipe of part.recipes) {
      const first = firstPage(recipe);
      if (first < part.from || first > part.to) outside.push(recipe);
      else if (!existing.some((other) => sameRecipe(other, recipe))) merged.push(recipe);
    }
  for (const recipe of outside)
    if (!merged.some((other) => sameRecipe(other, recipe))) merged.push(recipe);
  return merged.sort((a, b) => (firstPage(a) || 0) - (firstPage(b) || 0));
}

const NUMBER = /\d+(?:[.,]\d+)?/g;

/**
 * Ingredients whose amount has a number that isn't in the text of the recipe's own PDF pages: the
 * likeliest sign of a misread amount. Scanned pages have no text, so they can't be checked.
 */
export function amountsNotInPdf(recipe: ImportedRecipe, pageTexts: string[]): { name: string; amount: string }[] {
  const texts = recipe.pages.map((page) => pageTexts[page - 1] ?? "");
  if (!texts.length || texts.some((text) => text.replace(/\s/g, "").length < 40)) return [];
  const text = texts.join(" ");
  const joined = text.replace(/\s+/g, "");
  // PDFs often split a number into pieces, so the text without spaces is searched too.
  const numbers = new Set([...(text.match(NUMBER) ?? []), ...(joined.match(NUMBER) ?? [])]);
  return recipe.ingredients.filter(({ amount }) => {
    const wanted = amount.match(NUMBER) ?? [];
    if (wanted.every((number) => numbers.has(number))) return false;
    return !joined.includes(amount.replace(/\s+/g, ""));
  });
}
