import { useMemo } from "react";
import { useMealSlots, useStore } from "./app-store";
import { cookbookEntries } from "./cookbook";
import { DEFAULT_SELECTION, type MealCategory } from "./diet-data";
import { useApprovedRecipes } from "./imported-recipes";
import { packSizes } from "./quantities";
import { dishesFor, toDish, type WeekPlan } from "./week-plan";

/** Everything Plan and Zakupy need for the given days: dishes, package sizes and what is planned. */
export function useWeek(dates: string[]) {
  const recipes = useApprovedRecipes();
  const { rows } = recipes;
  const slots = useMealSlots();
  const people = useStore((s) => s.people);
  const days = useStore((s) => s.days);
  const ownSizes = useStore((s) => s.packSizes);
  const span = dates.join();

  const { entries, dishes, pools } = useMemo(() => {
    const all = cookbookEntries(rows);
    return {
      entries: new Map(all.map((entry) => [entry.recipe.id, entry])),
      dishes: all.map(toDish),
      pools: Object.fromEntries(slots.map((slot) => [slot, dishesFor(slot, rows)])),
    };
  }, [rows, slots]);
  const packs = useMemo(() => packSizes(dishes.flatMap((d) => d.needs), ownSizes), [dishes, ownSizes]);
  const plan = useMemo(
    () =>
      Object.fromEntries(
        span.split(",").filter(Boolean).map((date) => [
          date,
          Object.fromEntries(
            slots.map((slot) => [slot, days[date]?.selection[slot] ?? DEFAULT_SELECTION[slot]]),
          ),
        ]),
      ) as WeekPlan,
    [span, slots, days],
  );
  /** A day nobody planned shows the built-in dishes. */
  const isPlanned = (date: string) =>
    slots.some((slot) => (days[date]?.selection[slot] ?? DEFAULT_SELECTION[slot]) !== DEFAULT_SELECTION[slot]);
  const isEaten = (date: string, slot: MealCategory) => Boolean(days[date]?.eaten[slot]);

  return { recipes, entries, dishes, pools, packs, plan, slots, people, isPlanned, isEaten };
}
