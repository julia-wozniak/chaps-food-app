import { cookbookEntries, type CookbookEntry } from "./cookbook";
import { sourceFor, type MealCategory } from "./diet-data";
import type { ImportedRow } from "./meal-entry";
import { productFacts } from "./product-facts";
import { packRest, packRuns, packsToBuy, packsUsed, parseNeed, type Need, type Pack, type Packs } from "./quantities";

export type Dish = { id: string; name: string; meal: MealCategory | null; needs: Need[] };
/** date -> meal -> dish id, the same ids as the day's selection in the store. */
export type WeekPlan = Record<string, Partial<Record<MealCategory, string>>>;

export function toDish({ recipe, meal }: CookbookEntry): Dish {
  return { id: recipe.id, name: recipe.name, meal, needs: recipe.ingredients.map(parseNeed) };
}

/** The dishes a meal may use. When the user's PDF has dishes for this meal, only those are used. */
export function dishesFor(slot: MealCategory, rows: ImportedRow[]): Dish[] {
  const all = cookbookEntries(rows).filter((e) => e.meal === sourceFor(slot));
  const own = all.filter((e) => e.row);
  return (own.length ? own : all).map(toDish);
}

/** How many different dishes to aim for, as a part of all planned meals. */
export const VARIETY = { less: 0, even: 0.65, more: 0.82 } as const;
export type Variety = keyof typeof VARIETY;

export type PlanInput = {
  days: string[];
  slots: MealCategory[];
  pools: Partial<Record<MealCategory, Dish[]>>;
  packs: Packs;
  people?: number;
  variety?: Variety;
  /** Meals that must stay: locked by the user, eaten, or in the past. */
  locked?: WeekPlan;
  /** Dishes used by locked meals but not in any pool, so their products still count. */
  others?: Dish[];
  seed?: number;
};

const MAX_REPEATS = 2;
const ROUNDS = 8;
const STEPS = 3500;

/** What one product adds to the score of a week. Lower is better. */
function productCost(short: boolean, pack: Pack | undefined, perDay: Float64Array): number {
  if (!short) return 0.05;
  if (!pack) return 0.3;
  let used = 0;
  for (const part of perDay) used += part;
  const rest = packRest(used);
  let cost = 0.3 + 0.4 * rest + (rest * pack.size) / 150;
  // An opened package should be finished within a few days.
  for (const run of packRuns(perDay)) cost += 0.06 * Math.max(0, run.last - run.first - 2);
  return cost;
}

function randomFrom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Picks dishes so that opened packages get used up. Plain code, no AI: it only chooses which dish goes
 * on which day, each in its own meal, and never changes a recipe. The same seed gives the same week.
 */
export function planWeek(input: PlanInput): WeekPlan {
  const { days, slots, pools, packs, people = 1, variety = "even", locked = {}, others = [], seed = 1 } = input;
  const D = days.length;
  const S = slots.length;
  const random = randomFrom(seed);

  const dishes: Dish[] = [];
  const dishIndex = new Map<string, number>();
  const add = (dish: Dish) => {
    if (!dishIndex.has(dish.id)) dishIndex.set(dish.id, dishes.push(dish) - 1);
    return dishIndex.get(dish.id)!;
  };
  const pool = slots.map((slot) => (pools[slot] ?? []).map(add));
  others.forEach(add);

  const products: { short: boolean; pack?: Pack }[] = [];
  const productIndex = new Map<string, number>();
  const uses = dishes.map((dish) => {
    const parts = new Map<number, number>();
    for (const need of dish.needs) {
      if (!productIndex.has(need.key))
        productIndex.set(need.key, products.push({ short: productFacts(need.name).short, pack: packs[need.key] }) - 1);
      const p = productIndex.get(need.key)!;
      parts.set(p, (parts.get(p) ?? 0) + (packsUsed(need, packs[need.key]) ?? 0) * people);
    }
    return [...parts];
  });
  const P = products.length;

  const fixed = new Uint8Array(D * S);
  const free: number[] = [];
  for (let d = 0; d < D; d++)
    for (let s = 0; s < S; s++) {
      if (locked[days[d]]?.[slots[s]]) fixed[d * S + s] = 1;
      else if (pool[s].length) free.push(d * S + s);
    }
  const maxRepeats = MAX_REPEATS * Math.ceil(D / 7);
  const wanted = Math.min(Math.round(VARIETY[variety] * D * S), new Set(pool.flat()).size);

  let best: Int32Array | null = null;
  let bestCost = Infinity;

  for (let round = 0; round < (free.length ? ROUNDS : 1); round++) {
    const grid = new Int32Array(D * S).fill(-1);
    const perDay = Array.from({ length: P }, () => new Float64Array(D));
    const recipes = new Int32Array(P);
    const costs = new Float64Array(P);
    const onDay = dishes.map(() => new Uint8Array(D));
    const penalties = new Float64Array(dishes.length);
    const counts = new Int32Array(dishes.length);
    let distinct = 0;
    let cost = 0;

    const put = (cell: number, dish: number, sign: 1 | -1) => {
      if (dish < 0) return;
      const day = Math.floor(cell / S);
      for (const [p, amount] of uses[dish]) {
        perDay[p][day] = sign > 0 ? perDay[p][day] + amount : Math.max(0, perDay[p][day] - amount);
        if (perDay[p][day] < 1e-9) perDay[p][day] = 0;
        recipes[p] += sign;
      }
      onDay[dish][day] += sign;
      if (sign > 0 && counts[dish] === 0) distinct++;
      counts[dish] += sign;
      if (counts[dish] === 0) distinct--;
    };
    const settle = (dish: number) => {
      if (dish < 0) return;
      for (const [p] of uses[dish]) {
        const next = recipes[p] ? productCost(products[p].short, products[p].pack, perDay[p]) : 0;
        cost += next - costs[p];
        costs[p] = next;
      }
      let bad = Math.max(0, counts[dish] - maxRepeats);
      const row = onDay[dish];
      for (let d = 0; d < D; d++) {
        if (row[d] > 1) bad += row[d] - 1;
        if (d && row[d] && row[d - 1]) bad++;
      }
      const next = 50 * bad;
      cost += next - penalties[dish];
      penalties[dish] = next;
    };
    const total = () => cost + 2 * Math.max(0, wanted - distinct);

    for (let cell = 0; cell < D * S; cell++) {
      const id = locked[days[Math.floor(cell / S)]]?.[slots[cell % S]];
      if (fixed[cell]) grid[cell] = dishIndex.get(id!) ?? -1;
      else if (pool[cell % S].length) grid[cell] = pool[cell % S][Math.floor(random() * pool[cell % S].length)];
      put(cell, grid[cell], 1);
    }
    dishes.forEach((_, i) => settle(i));
    let current = total();
    if (current < bestCost) [best, bestCost] = [grid.slice(), current];

    const replace = (cell: number, dish: number) => {
      const old = grid[cell];
      put(cell, old, -1);
      put(cell, dish, 1);
      grid[cell] = dish;
      settle(old);
      settle(dish);
    };
    for (let step = 0; step < (free.length ? STEPS : 0); step++) {
      const a = free[Math.floor(random() * free.length)];
      const oldA = grid[a];
      const b = random() < 0.3 ? free[Math.floor(random() * free.length)] : -1;
      const swap = b >= 0 && b !== a && b % S === a % S;
      const oldB = swap ? grid[b] : -1;
      if (swap) {
        if (oldA === oldB) continue;
        replace(a, oldB);
        replace(b, oldA);
      } else {
        const options = pool[a % S];
        const next = options[Math.floor(random() * options.length)];
        if (next === oldA) continue;
        replace(a, next);
      }
      const after = total();
      const heat = 0.25 * (1 - step / STEPS);
      if (after <= current || random() < Math.exp((current - after) / (heat + 1e-9))) {
        current = after;
        if (current < bestCost - 1e-9) [best, bestCost] = [grid.slice(), current];
      } else {
        replace(a, oldA);
        if (swap) replace(b, oldB);
      }
    }
  }

  const plan: WeekPlan = {};
  days.forEach((date, d) => {
    plan[date] = {};
    slots.forEach((slot, s) => {
      const dish = best ? best[d * S + s] : -1;
      const id = locked[date]?.[slot] ?? (dish >= 0 ? dishes[dish].id : undefined);
      if (id) plan[date][slot] = id;
    });
  });
  return plan;
}

/** What is usually left when dishes are picked at random from the same recipes, under the same rules. */
export function usualRest(
  { days, slots, pools, packs, people = 1 }: Pick<PlanInput, "days" | "slots" | "pools" | "packs" | "people">,
  samples = 41,
): number {
  const random = randomFrom(7);
  const dishes = slots.flatMap((slot) => pools[slot] ?? []);
  const rests: number[] = [];
  while (rests.length < samples) {
    const plan: WeekPlan = {};
    const count: Record<string, number> = {};
    let yesterday: string[] = [];
    for (const date of days) {
      const today: string[] = [];
      plan[date] = {};
      for (const slot of slots) {
        const pool = pools[slot] ?? [];
        if (!pool.length) continue;
        const fits = pool.filter(
          ({ id }) => (count[id] ?? 0) < MAX_REPEATS && !today.includes(id) && !yesterday.includes(id),
        );
        const from = fits.length ? fits : pool;
        const { id } = from[Math.floor(random() * from.length)];
        plan[date][slot] = id;
        count[id] = (count[id] ?? 0) + 1;
        today.push(id);
      }
      yesterday = today;
    }
    rests.push(summarizeWeek(plan, dishes, packs, people).restGrams);
  }
  return rests.sort((a, b) => a - b)[samples >> 1];
}

export type PackUse = {
  key: string;
  name: string;
  pack: Pack;
  /** In packages, already multiplied by the number of people. */
  uses: { date: string; slot: MealCategory; amount: number }[];
  buy: number;
  /** Part of a package left after the last meal, and the same in grams. */
  rest: number;
  restGrams: number;
  /** Packages opened on one day and finished on another. */
  shared: { from: string; to: string }[];
};

export type WeekSummary = {
  /** Short-lived products with a known package, the most left first. */
  packs: PackUse[];
  restGrams: number;
  /** Short-lived products whose package size nobody gave. Their leftovers are not counted. */
  unknown: { key: string; name: string }[];
  products: number;
  dishes: number;
  /** Meals whose dish no longer exists, so the numbers leave it out. */
  missing: { date: string; slot: MealCategory }[];
};

/** Counts leftovers of any week, planned by code or by hand. */
export function summarizeWeek(plan: WeekPlan, dishes: Dish[], packs: Packs, people = 1): WeekSummary {
  const byId = new Map(dishes.map((dish) => [dish.id, dish]));
  const dates = Object.keys(plan).sort();
  const products = new Map<string, { name: string; uses: PackUse["uses"]; countable: boolean }>();
  const used = new Set<string>();
  const missing: WeekSummary["missing"] = [];
  for (const date of dates)
    for (const [slot, id] of Object.entries(plan[date]) as [MealCategory, string][]) {
      const dish = byId.get(id);
      if (!dish) {
        missing.push({ date, slot });
        continue;
      }
      used.add(id);
      for (const need of dish.needs) {
        const product = products.get(need.key) ?? { name: need.name, uses: [], countable: true };
        products.set(need.key, product);
        const amount = packsUsed(need, packs[need.key]);
        if (amount === null) product.countable = false;
        else product.uses.push({ date, slot, amount: amount * people });
      }
    }

  const summary: WeekSummary = { packs: [], restGrams: 0, unknown: [], products: products.size, dishes: used.size, missing };
  for (const [key, { name, uses, countable }] of products) {
    if (!productFacts(name).short) continue;
    if (!countable) {
      summary.unknown.push({ key, name });
      continue;
    }
    const perDay = dates.map((date) => uses.reduce((sum, u) => sum + (u.date === date ? u.amount : 0), 0));
    const total = uses.reduce((sum, u) => sum + u.amount, 0);
    const rest = packRest(total);
    summary.packs.push({
      key,
      name,
      pack: packs[key],
      uses,
      buy: packsToBuy(total),
      rest,
      restGrams: Math.round(rest * packs[key].size),
      shared: packRuns(perDay)
        .filter((run) => run.last > run.first)
        .map((run) => ({ from: dates[run.first], to: dates[run.last] })),
    });
  }
  summary.packs.sort((a, b) => b.restGrams - a.restGrams || a.name.localeCompare(b.name, "pl"));
  summary.restGrams = summary.packs.reduce((sum, p) => sum + p.restGrams, 0);
  return summary;
}

export type SwapOption = { dish: Dish; restGrams: number; products: number; repeats: number };

/** Other dishes for one meal, the ones that leave the least first. A dish already planned twice goes last. */
export function rankSwaps(
  plan: WeekPlan,
  at: { date: string; slot: MealCategory },
  pool: Dish[],
  dishes: Dish[],
  packs: Packs,
  people = 1,
): SwapOption[] {
  const current = plan[at.date]?.[at.slot];
  const elsewhere = Object.entries(plan).flatMap(([date, day]) =>
    Object.entries(day).flatMap(([slot, id]) => (date === at.date && slot === at.slot ? [] : [id])),
  );
  return pool
    .filter((dish) => dish.id !== current)
    .map((dish) => {
      const next = { ...plan, [at.date]: { ...plan[at.date], [at.slot]: dish.id } };
      const { restGrams, products } = summarizeWeek(next, [...dishes, dish], packs, people);
      return { dish, restGrams, products, repeats: elsewhere.filter((id) => id === dish.id).length };
    })
    .sort(
      (a, b) =>
        Number(a.repeats >= MAX_REPEATS) - Number(b.repeats >= MAX_REPEATS) ||
        a.restGrams - b.restGrams ||
        a.repeats - b.repeats ||
        a.products - b.products,
    );
}
