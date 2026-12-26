import { describe, expect, it } from "vitest";
import {
  cookbookEntries,
  filterCookbook,
  findEntry,
  nextMeal,
  recipeComment,
  simplestFor,
} from "./cookbook";
import type { ImportedRow } from "./meal-entry";

const row = (id: string, name: string, label: string, steps: number, items = ["Ryż"]): ImportedRow => ({
  id,
  import_id: "i1",
  recipe: {
    name,
    ingredients: items.map((item) => ({ name: item, amount: "50 g" })),
    steps: Array.from({ length: steps }, (_, i) => `Krok ${i + 1}`),
    pages: [1],
    notes: `${label}\nPROPOZYCJA 1\n400 kcal | B: 20 g - T: 14 g - W: 57 g`,
  },
});
const rows = [
  row("a", "Curry z łososiem", "Obiad", 9, ["Łosoś", "Ryż"]),
  row("b", "Leczo", "Obiad", 4),
  row("c", "Sałatka", "Obiad", 4, ["Ryż", "Tuńczyk"]),
  row("d", "Burger", "Obiad", 3),
  row("e", "Jogurt", "Przekąska", 2),
  row("f", "Bez opisu", "Obiad", 0),
];
const names = (list: { recipe: { name: string } }[]) => list.map((e) => e.recipe.name);

describe("cookbook", () => {
  const all = cookbookEntries(rows);
  it("puts the user's recipes first and knows their meal", () => {
    expect(all[0]).toMatchObject({ meal: "obiad", recipe: { id: "pdf:a" } });
    expect(all[4].meal).toBe("ii-sniadanie");
    expect(all.length).toBeGreaterThan(rows.length);
  });
  it("finds both kinds by id, and nothing for a deleted recipe", () => {
    expect(findEntry("pdf:b", rows)?.recipe.name).toBe("Leczo");
    expect(findEntry("sn1", rows)?.meal).toBe("sniadanie");
    expect(findEntry("pdf:gone", rows)).toBeNull();
  });
  it("searches names and ingredients, all words, without Polish letters", () => {
    expect(names(filterCookbook(all, { q: "losos ryz", own: true }))).toEqual(["Curry z łososiem"]);
    expect(filterCookbook(all, { q: "zzz" })).toEqual([]);
  });
  it("combines filters", () => {
    expect(names(filterCookbook(all, { meal: "obiad", favorites: ["pdf:d", "pdf:e"] }))).toEqual(["Burger"]);
    const quick = filterCookbook(all, { quick: true });
    expect(quick.length).toBeGreaterThan(0);
    expect(quick.every((e) => (e.recipe.time ?? 99) <= 15)).toBe(true);
  });
});

describe("simplestFor", () => {
  it("takes the user's own dishes for that meal with the least work", () => {
    expect(names(simplestFor("obiad", rows))).toEqual(["Burger", "Leczo", "Sałatka"]);
  });
  it("uses snacks for the afternoon meal", () => {
    expect(names(simplestFor("podwieczorek", rows))).toEqual(["Jogurt"]);
  });
  it("falls back to built-in dishes, shortest first", () => {
    const times = simplestFor("kolacja", rows).map((e) => e.recipe.time ?? 0);
    expect(times).toHaveLength(3);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe("nextMeal", () => {
  const slots = ["sniadanie", "ii-sniadanie", "obiad", "kolacja"] as const;
  it.each([
    [8, {}, "sniadanie"],
    [15, {}, "obiad"],
    [15, { obiad: true }, "kolacja"],
    [20, { kolacja: true }, "obiad"],
    [null, { sniadanie: true }, "ii-sniadanie"],
    [9, { sniadanie: true, "ii-sniadanie": true, obiad: true, kolacja: true }, null],
  ])("at %s with %j eaten shows %s", (hour, eaten, slot) =>
    expect(nextMeal([...slots], eaten, hour)).toBe(slot),
  );
});

it("keeps only the PDF's own comment", () => {
  expect(recipeComment(rows[0].recipe)).toBe("");
  expect(
    recipeComment({ notes: "Kolacja\nPROPOZYCJA 5\n476 kcal | B: 27 g\n\nKOMENTARZ DO PRZEPISU\nMożna też na zimno." }),
  ).toBe("Można też na zimno.");
});
