import type { MealCategory } from "./diet-data";
import { scaleAmount } from "./portions";
import { AISLES, productFacts, type Aisle } from "./product-facts";
import { packsToBuy, packsUsed, type Packs, type PackUnit } from "./quantities";
import type { Dish, WeekPlan } from "./week-plan";

export type ShoppingItem = {
  key: string;
  name: string;
  g: number;
  ml: number;
  /** Amounts that can't be added up, as the recipe prints them. */
  asPrinted: string[];
  /** Whole packages to buy, when every recipe's amount could be counted in them. */
  buy: { count: number; unit: PackUnit; size: number } | null;
  uses: { date: string; meal: MealCategory; dish: string; amount: string }[];
};
export type ShoppingAisle = { aisle: Aisle; items: ShoppingItem[] };
/** A product is bought or at home for given days, not forever: a new dish later in the week needs more. */
export type ShoppingStatus = "buy" | "bought" | "home";

type Counted = { item: ShoppingItem; packs: number | null };

function collect(
  plan: WeekPlan,
  dishes: Dish[],
  packs: Packs,
  people: number,
  include: (key: string, date: string) => boolean,
): Map<string, Counted> {
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));
  const found = new Map<string, Counted>();
  for (const date of Object.keys(plan).sort())
    for (const [meal, id] of Object.entries(plan[date]) as [MealCategory, string][]) {
      const dish = byId.get(id);
      for (const need of dish?.needs ?? []) {
        if (!include(need.key, date)) continue;
        const entry: Counted = found.get(need.key) ?? {
          item: { key: need.key, name: need.name, g: 0, ml: 0, asPrinted: [], buy: null, uses: [] },
          packs: 0,
        };
        found.set(need.key, entry);
        const { item } = entry;
        const amount = scaleAmount(need.printed, people);
        if (need.g !== null) item.g += need.g * people;
        else if (need.ml !== null) item.ml += need.ml * people;
        // "do smaku" once is enough, two unclear amounts are both needed.
        else if (amount && (/\d/.test(amount) || !item.asPrinted.includes(amount)))
          item.asPrinted.push(amount);
        const used = packsUsed(need, packs[need.key]);
        entry.packs = used === null || entry.packs === null ? null : entry.packs + used * people;
        item.uses.push({ date, meal, dish: dish!.name, amount });
      }
    }
  for (const { item, packs: used } of found.values()) {
    const pack = packs[item.key];
    if (used && pack) item.buy = { count: packsToBuy(used), unit: pack.unit, size: pack.size };
    item.g = Math.round(item.g * 10) / 10;
    item.ml = Math.round(item.ml * 10) / 10;
  }
  return found;
}

const byName = (a: ShoppingItem, b: ShoppingItem) => a.name.localeCompare(b.name, "pl");

/**
 * One list for the chosen days: the same product once, with its amounts added up, by shop section.
 * What is already bought or at home goes to its own list. A package bought earlier covers later days
 * too, so half a can left from Wednesday's shopping isn't bought again for Friday.
 */
export function shoppingLists(
  plan: WeekPlan,
  dishes: Dish[],
  packs: Packs,
  people = 1,
  status: (key: string, date: string) => ShoppingStatus = () => "buy",
): { buy: ShoppingAisle[]; bought: ShoppingItem[]; home: ShoppingItem[] } {
  const part = (wanted: ShoppingStatus[]) =>
    collect(plan, dishes, packs, people, (key, date) => wanted.includes(status(key, date)));
  const all = part(["buy", "bought", "home"]);
  const covered = part(["bought", "home"]);
  const bought = part(["bought"]);
  const home = part(["home"]);

  const groups = new Map<Aisle, ShoppingItem[]>();
  for (const [key, { item }] of part(["buy"])) {
    const before = covered.get(key);
    const whole = all.get(key)!;
    if (before?.item.buy && item.buy && whole.item.buy) {
      const count = whole.item.buy.count - before.item.buy.count;
      if (count <= 0) {
        (bought.has(key) ? bought : home).set(key, whole);
        continue;
      }
      item.buy = { ...item.buy, count };
    }
    const { aisle } = productFacts(item.name);
    groups.set(aisle, [...(groups.get(aisle) ?? []), item]);
  }
  const list = (found: Map<string, Counted>) => [...found.values()].map(({ item }) => item).sort(byName);
  return {
    buy: AISLES.filter((aisle) => groups.has(aisle)).map((aisle) => ({
      aisle,
      items: groups.get(aisle)!.sort(byName),
    })),
    bought: list(bought),
    home: list(home),
  };
}
