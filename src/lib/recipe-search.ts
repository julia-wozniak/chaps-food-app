import { z } from "zod";
import { MAX_PEOPLE } from "./app-store";

const meal = z.enum(["sniadanie", "ii-sniadanie", "obiad", "podwieczorek", "kolacja"]);

/** Address of a recipe or its cooking mode: the planned day and meal, if any, and the portions. */
export const recipeSearch = z.object({
  date: z.string().date().optional().catch(undefined),
  posilek: meal.optional().catch(undefined),
  porcje: z.coerce.number().int().min(1).max(MAX_PEOPLE).optional().catch(undefined),
});

export const cookSearch = recipeSearch.extend({
  krok: z.coerce.number().int().min(0).optional().catch(undefined),
});

const flag = z.literal(1).optional().catch(undefined);

export const cookbookSearch = z.object({
  q: z.coerce.string().max(100).optional().catch(undefined),
  posilek: meal.optional().catch(undefined),
  ulubione: flag,
  szybkie: flag,
  moje: flag,
});
