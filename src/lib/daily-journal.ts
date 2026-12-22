import { z } from "zod";
import { profileSettingsSchema, type ProfileSettings } from "./profile-settings";
import { DEFAULT_SELECTION, findRecipeAnywhere, type MealCategory } from "./diet-data";
import type { DayState } from "./app-store";

export const DRINK_TYPES = ["water", "tea", "coffee", "milk", "juice", "other"] as const;
export type DrinkType = (typeof DRINK_TYPES)[number];
export const DRINK_LABELS: Record<DrinkType, string> = {
  water: "Woda",
  tea: "Herbata",
  coffee: "Kawa",
  milk: "Mleko / napój roślinny",
  juice: "Sok",
  other: "Inny napój",
};
export type DrinkEntry = { id: string; type: DrinkType; ml: number; time: string };
const mealKeys = ["sniadanie", "ii-sniadanie", "obiad", "podwieczorek", "kolacja"] as const;
const selection = z.object(
  Object.fromEntries(mealKeys.map((key) => [key, z.string()])) as Record<MealCategory, z.ZodString>,
);
const eaten = z.object(
  Object.fromEntries(mealKeys.map((key) => [key, z.boolean()])) as Record<
    MealCategory,
    z.ZodBoolean
  >,
);
export const daySchema = z.object({
  selection,
  eaten,
  hydration: z.number().nonnegative(),
  notes: z.string().max(20000),
  stress: z.number().min(0).max(5),
  steps: z.number().default(0),
  breathwork: z.boolean().default(false),
  drinks: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(DRINK_TYPES),
        ml: z.number().positive(),
        time: z.string(),
      }),
    )
    .optional(),
});
export const journalSchema = z.object({ state: daySchema, targets: profileSettingsSchema });
export type Journal = { state: DayState; targets: ProfileSettings };
export function addDrink(day: DayState, entry: DrinkEntry): DayState {
  return { ...day, hydration: day.hydration + entry.ml, drinks: [...(day.drinks ?? []), entry] };
}
export function removeDrink(day: DayState, type: DrinkType, ml: number): DayState {
  if (!Number.isFinite(ml) || ml <= 0) return day;
  let remaining = ml;
  const drinks = [...(day.drinks ?? [])];
  for (let i = drinks.length - 1; i >= 0 && remaining > 0; i--) {
    const entry = drinks[i];
    if (entry.type !== type) continue;
    const removed = Math.min(remaining, entry.ml);
    remaining -= removed;
    if (removed === entry.ml) drinks.splice(i, 1);
    else drinks[i] = { ...entry, ml: entry.ml - removed };
  }
  const legacy = Math.max(0, day.hydration - (day.drinks ?? []).reduce((n, d) => n + d.ml, 0));
  const legacyRemoved = type === "water" ? Math.min(remaining, legacy) : 0;
  return {
    ...day,
    drinks,
    hydration: Math.max(0, day.hydration - (ml - remaining) - legacyRemoved),
  };
}
export function summarizeDay(
  { state, targets }: Journal,
  kcalOf?: (id: string) => number | null,
) {
  const slots: MealCategory[] =
    targets.mealsPerDay === 3
      ? ["sniadanie", "obiad", "kolacja"]
      : targets.mealsPerDay === 5
        ? [...mealKeys]
        : ["sniadanie", "ii-sniadanie", "obiad", "kolacja"];
  let kcal = 0,
    count = 0;
  for (const slot of slots)
    if (state.eaten[slot]) {
      count++;
      const id = state.selection[slot] ?? DEFAULT_SELECTION[slot];
      kcal += (kcalOf ? kcalOf(id) : findRecipeAnywhere(id)?.recipe.macros.kcal) ?? 0;
    }
  return {
    count,
    meals: targets.mealsPerDay,
    kcal,
    kcalTarget: targets.kcalTarget,
    hydration: state.hydration,
    hydrationTarget: targets.hydrationTarget,
  };
}
