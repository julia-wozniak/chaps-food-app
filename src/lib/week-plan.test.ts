import { describe, expect, it } from "vitest";
import type { MealCategory } from "./diet-data";
import type { ImportedRow } from "./meal-entry";
import { packSizes, parseNeed } from "./quantities";
import { shoppingLists } from "./shopping";
import { dishesFor, planWeek, rankSwaps, summarizeWeek, usualRest, type Dish, type WeekPlan } from "./week-plan";

const dish = (id: string, meal: MealCategory, items: Record<string, string>): Dish => ({
  id,
  name: id,
  meal,
  needs: Object.entries(items).map(([name, amount]) => parseNeed({ name, amount })),
});
const DAYS = Array.from({ length: 7 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
const LUNCH = [
  dish("curry", "obiad", { "Pomidory w puszce": "200 g; 0.5 puszka", Ryż: "50 g" }),
  dish("leczo", "obiad", { "Pomidory w puszce": "200 g; 0.5 puszka", Papryka: "60 g; 0.5 sztuka" }),
  dish("łosoś", "obiad", { Bakłażan: "125 g; 0.5 sztuka", Ryż: "50 g" }),
  dish("makaron", "obiad", { Ogórek: "90 g; 0.5 sztuka", Makaron: "80 g" }),
];
const DINNER = [
  dish("sałatka", "kolacja", { Papryka: "60 g; 0.5 sztuka", Ogórek: "90 g; 0.5 sztuka" }),
  dish("kanapki", "kolacja", { Ogórek: "180 g; 1 sztuka", Chleb: "80 g" }),
  dish("omlet", "kolacja", { Jajko: "100 g; 2 sztuka", Bakłażan: "125 g; 0.5 sztuka" }),
  dish("zupa", "kolacja", { Papryka: "120 g; 1 sztuka", Chleb: "80 g" }),
];
const ALL = [...LUNCH, ...DINNER];
const packs = packSizes(ALL.flatMap((d) => d.needs));
const pools = { obiad: LUNCH, kolacja: DINNER };
const slots: MealCategory[] = ["obiad", "kolacja"];

/** Same dish at most twice in 7 days, never on two days in a row or twice a day. */
function breaksRules(plan: WeekPlan): boolean {
  const days = Object.keys(plan).sort().map((d) => Object.values(plan[d]));
  const all = days.flat();
  return (
    all.some((id) => all.filter((x) => x === id).length > 2) ||
    days.some((day, i) => new Set(day).size < day.length || (i > 0 && day.some((id) => days[i - 1].includes(id))))
  );
}

describe("planning a week", () => {
  it("fills every meal with a dish of that meal and keeps the rules", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const plan = planWeek({ days: DAYS, slots, pools, packs, seed });
      expect(Object.keys(plan)).toEqual(DAYS);
      for (const day of Object.values(plan)) {
        expect(LUNCH.map((d) => d.id)).toContain(day.obiad);
        expect(DINNER.map((d) => d.id)).toContain(day.kolacja);
      }
      expect(breaksRules(plan)).toBe(false);
    }
  });

  it("gives the same week for the same seed", () => {
    const input = { days: DAYS, slots, pools, packs, seed: 4 };
    expect(planWeek(input)).toEqual(planWeek(input));
  });

  it.each([1, 2, 3])("leaves as little as the best of all possible weeks, for %i people", (people) => {
    const days = DAYS.slice(0, 3);
    let least = Infinity;
    for (let n = 0; n < 4 ** 6; n++) {
      const at = (i: number) => Math.floor(n / 4 ** i) % 4;
      const plan: WeekPlan = Object.fromEntries(
        days.map((d, i) => [d, { obiad: LUNCH[at(i)].id, kolacja: DINNER[at(i + 3)].id }]),
      );
      if (!breaksRules(plan)) least = Math.min(least, summarizeWeek(plan, ALL, packs, people).restGrams);
    }
    const plan = planWeek({ days, slots, pools, packs, people, variety: "less" });
    expect(summarizeWeek(plan, ALL, packs, people).restGrams).toBe(least);
  });

  it("never changes locked meals, even when the dish is gone", () => {
    const locked: WeekPlan = { [DAYS[0]]: { obiad: "makaron" }, [DAYS[3]]: { kolacja: "pdf:usunięty" } };
    const plan = planWeek({ days: DAYS, slots, pools, packs, locked });
    expect(plan[DAYS[0]].obiad).toBe("makaron");
    expect(plan[DAYS[3]].kolacja).toBe("pdf:usunięty");
    expect(summarizeWeek(plan, ALL, packs).missing).toEqual([{ date: DAYS[3], slot: "kolacja" }]);
  });

  it("aims for more different dishes when asked", () => {
    const count = (variety: "less" | "more") =>
      summarizeWeek(planWeek({ days: DAYS.slice(0, 4), slots, pools, packs, variety }), ALL, packs).dishes;
    expect(count("more")).toBeGreaterThanOrEqual(count("less"));
    expect(count("more")).toBeGreaterThanOrEqual(7);
  });

  it("works with one dish, no dishes and no days", () => {
    const one = planWeek({ days: DAYS, slots, pools: { obiad: [LUNCH[0]] }, packs });
    expect(Object.values(one).every((day) => day.obiad === "curry" && !day.kolacja)).toBe(true);
    expect(planWeek({ days: [], slots, pools, packs })).toEqual({});
  });

  it("uses only the user's own dishes for a meal that has them", () => {
    const row: ImportedRow = {
      id: "a",
      import_id: null,
      recipe: { name: "Curry", ingredients: [], steps: ["Gotuj."], pages: [1], notes: "Obiad\nPROPOZYCJA 1" },
    };
    expect(dishesFor("obiad", [row]).map((d) => d.id)).toEqual(["pdf:a"]);
    expect(dishesFor("podwieczorek", [row]).length).toBeGreaterThan(1);
  });
});

describe("a week's leftovers", () => {
  const plan: WeekPlan = {
    [DAYS[1]]: { obiad: "curry" },
    [DAYS[3]]: { obiad: "leczo" },
  };
  it("says which package is finished on which day, and what is left", () => {
    const summary = summarizeWeek(plan, ALL, packs);
    const by = Object.fromEntries(summary.packs.map((p) => [p.name, p]));
    expect(by["Pomidory w puszce"]).toMatchObject({ buy: 1, restGrams: 0, shared: [{ from: DAYS[1], to: DAYS[3] }] });
    expect(by["Papryka"]).toMatchObject({ buy: 1, restGrams: 60, shared: [] });
    expect(summary.restGrams).toBe(60);
  });
  it("lists fresh products with no known package instead of counting them as zero", () => {
    const spinach = dish("szpinakowe", "obiad", { Szpinak: "25 g; 1 garść" });
    const summary = summarizeWeek({ [DAYS[0]]: { obiad: "szpinakowe" } }, [spinach], {});
    expect(summary.unknown.map((p) => p.name)).toEqual(["Szpinak"]);
    expect(summary.packs).toEqual([]);
  });
  it("offers swaps that leave the least first", () => {
    const options = rankSwaps(plan, { date: DAYS[3], slot: "obiad" }, LUNCH, ALL, packs);
    expect(options.map((o) => o.dish.id)).not.toContain("leczo");
    const rests = options.map((o) => o.restGrams);
    expect(rests).toEqual([...rests].sort((a, b) => a - b));
    const twice = rankSwaps({ ...plan, [DAYS[5]]: { obiad: "curry" } }, { date: DAYS[3], slot: "obiad" }, LUNCH, ALL, packs);
    expect(twice.at(-1)!.dish.id).toBe("curry");
    const next = summarizeWeek({ ...plan, [DAYS[3]]: { obiad: options[0].dish.id } }, ALL, packs);
    expect(options[0].restGrams).toBe(next.restGrams);
  });
});

describe("one shopping list for the days", () => {
  const plan: WeekPlan = {
    [DAYS[0]]: { obiad: "curry", kolacja: "sałatka" },
    [DAYS[1]]: { obiad: "leczo", kolacja: "taste" },
  };
  const taste = dish("taste", "kolacja", { Sól: "do smaku", Oliwa: "2 łyżki", "Oliwa z oliwek": "2 łyżki", Ogórek: "90 g; 0.5 sztuka" });
  const flat = (people: number) =>
    Object.fromEntries(shoppingLists(plan, [...ALL, taste], packs, people).buy.flatMap((a) => a.items).map((i) => [i.name, i]));

  it("adds up the same product and counts whole packages", () => {
    const list = flat(1);
    expect(list["Pomidory w puszce"]).toMatchObject({ g: 400, buy: { count: 1, unit: "puszka", size: 400 } });
    expect(list["Papryka"]).toMatchObject({ g: 120, buy: { count: 1, unit: "sztuka" } });
    expect(list["Papryka"].uses).toHaveLength(2);
    expect(list["Ryż"]).toMatchObject({ g: 50, buy: null });
  });
  it("multiplies by people", () => {
    expect(flat(3)["Pomidory w puszce"]).toMatchObject({ g: 1200, buy: { count: 3 } });
  });
  it("keeps amounts that can't be added up", () => {
    expect(flat(1)["Oliwa"].asPrinted).toEqual(["2 łyżki", "2 łyżki"]);
    expect(flat(2)["Oliwa"].asPrinted).toEqual(["4 łyżki", "4 łyżki"]);
    expect(flat(2)["Sól"].asPrinted).toEqual(["do smaku"]);
  });
  it("groups by shop section", () => {
    const aisles = shoppingLists(plan, [...ALL, taste], packs).buy.map((a) => a.aisle);
    expect(aisles).toEqual(["Warzywa i owoce", "Kasze, mąki i płatki", "Puszki i słoiki", "Oleje i przyprawy"]);
  });

  const names = (items: { name: string }[]) => items.map((i) => i.name);
  it("doesn't buy again what an opened package still covers", () => {
    const lists = shoppingLists(plan, ALL, packs, 1, (key, date) =>
      key === "pomidory w puszce" && date === DAYS[0] ? "bought" : "buy",
    );
    expect(names(lists.buy.flatMap((a) => a.items))).not.toContain("Pomidory w puszce");
    expect(lists.bought[0]).toMatchObject({ name: "Pomidory w puszce", g: 400 });
  });
  it("asks only for the missing packages when more people eat", () => {
    const lists = shoppingLists(plan, ALL, packs, 3, (key, date) =>
      key === "pomidory w puszce" && date === DAYS[0] ? "bought" : "buy",
    );
    const cans = lists.buy.flatMap((a) => a.items).find((i) => i.name === "Pomidory w puszce");
    expect(cans).toMatchObject({ g: 600, buy: { count: 1 } }); // 3 cans in all, 2 bought
    expect(lists.bought[0]).toMatchObject({ g: 600, buy: { count: 2 } });
  });
  it("keeps products at home apart", () => {
    const lists = shoppingLists(plan, ALL, packs, 1, (key) => (key === "ryz" ? "home" : "buy"));
    expect(names(lists.home)).toEqual(["Ryż"]);
    expect(names(lists.buy.flatMap((a) => a.items))).not.toContain("Ryż");
  });
});

describe("a usual week for comparison", () => {
  it("is steady and not better than a planned one", () => {
    const input = { days: DAYS, slots, pools, packs };
    const usual = usualRest(input);
    expect(usualRest(input)).toBe(usual);
    expect(summarizeWeek(planWeek(input), ALL, packs).restGrams).toBeLessThanOrEqual(usual);
  });
});
