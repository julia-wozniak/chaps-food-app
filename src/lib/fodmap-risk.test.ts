import { describe, expect, it } from "vitest";
import { RECIPES, MEAL_ORDER } from "./diet-data";
import { FODMAP_PRODUCTS, RATED_PRODUCTS, type FodmapProduct } from "./fodmap-data";
import { ingredientRisk, parseGrams, recipeRisk } from "./fodmap-risk";

const source = { title: "Test source", url: "https://example.org", checkedOn: "2026-01-01" };
// Invented limits: they test the rules, not real foods.
const foods: FodmapProduct[] = [
  { name: "Mleko bez laktozy", category: "x", source, limits: { lowUpTo: 250 } },
  { name: "Jogurt naturalny", category: "x", source, limits: { lowUpTo: 0 } },
  { name: "Jogurt bez laktozy", category: "x", source, limits: { lowUpTo: 200 } },
  { name: "Chleb orkiszowy na zakwasie", category: "x", source, limits: { lowUpTo: 50 } },
  { name: "Herbata koperkowa", category: "x", source, limits: { lowUpTo: 0 } },
  { name: "Ryż", category: "x", source, limits: { lowUpTo: 200 } },
  { name: "Ziemniaki", category: "x", source, limits: { lowUpTo: 100, moderateUpTo: 200 } },
  { name: "Czosnek", aliases: ["ząbek czosnku", "ząbki czosnku"], category: "x", source, limits: { lowUpTo: 0 } },
  { name: "Bez źródła", category: "x", green: "75 g", limits: { lowUpTo: 75 } },
];
const level = (name: string, amount = "50 g") => ingredientRisk(name, amount, foods).level;
const recipe = (...items: [string, string][]) =>
  recipeRisk({ ingredients: items.map(([name, amount]) => ({ name, amount })) }, foods);

describe("ingredient matching", () => {
  it.each(["Mleko", "Jogurt", "Chleb", "Koper", "Jogurt naturalny bez laktozy"])(
    "does not borrow a rating from a similar name: %s",
    (name) => expect(level(name)).toBe("unknown"),
  );
  it("matches exact names and approved aliases, ignoring case and accents", () => {
    expect(level("jogurt BEZ laktozy")).toBe("green");
    expect(level("Ząbek czosnku", "1 szt.")).toBe("red");
    expect(level("2 ząbki czosnku", "")).toBe("red");
  });
  it("never rates a food without a source", () => {
    expect(level("Bez źródła")).toBe("unknown");
    expect(RATED_PRODUCTS.every((p) => p.source && p.limits)).toBe(true);
    expect(ingredientRisk(FODMAP_PRODUCTS[0].name, "10 g").level).toBe("unknown");
  });
});

describe("portions", () => {
  it("rates by amount", () => {
    expect(level("Ziemniaki", "100 g")).toBe("green");
    expect(level("Ziemniaki", "150 g")).toBe("orange");
    expect(level("Ziemniaki", "5 kg")).toBe("red");
    expect(level("Ryż", "201 g")).toBe("red");
  });
  it("does not guess when the amount is not a weight", () => {
    expect(level("Ziemniaki", "")).toBe("unknown");
    expect(level("Ziemniaki", "2 sztuki")).toBe("unknown");
  });
  it.each([
    ["75 g", 75], ["0,5 kg", 500], ["1 szt. (75 g)", 75], ["1 500 g", 1500], ["50-75 g", 75], ["100g", 100],
    ["2 x 75 g", null], ["75 g + 30 g", null], ["2 szt. po 75 g", null], ["2 szt. (75 g)", null], ["1/2 kg", null],
    ["3 garście", null], ["2 główki", null], ["", null],
  ] as const)("reads %s as %s", (text, grams) => expect(parseGrams(text)).toBe(grams));
});

describe("recipe rating", () => {
  it("is never low when an ingredient is unknown or unmeasured", () => {
    expect(recipe(["Ryż", "100 g"], ["Marchew", "50 g"])).toBe("unknown");
    expect(recipe(["Ryż", ""])).toBe("unknown");
    expect(recipe()).toBe("unknown");
  });
  it("shows a known high ingredient even when others are unknown", () => {
    expect(recipe(["Ryż", "100 g"], ["Marchew", "50 g"], ["2 ząbki czosnku", ""])).toBe("red");
  });
  it("is low only when every ingredient is known and within its portion", () => {
    expect(recipe(["Ryż", "100 g"], ["Ziemniaki", "50 g"])).toBe("green");
    expect(recipe(["Ryż", "100 g"], ["Ziemniaki", "150 g"])).toBe("orange");
  });
  it("shows no unsourced rating on built-in recipes", () => {
    const all = MEAL_ORDER.flatMap((meal) => RECIPES[meal]);
    expect(new Set(all.map((r) => recipeRisk(r)))).toEqual(new Set(["unknown"]));
  });
});
