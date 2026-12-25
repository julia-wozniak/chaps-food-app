import { describe, expect, it } from "vitest";
import { productFacts, productKey } from "./product-facts";
import { packRest, packRuns, packSizes, packsToBuy, packsUsed, parseNeed } from "./quantities";

const need = (name: string, amount: string) => parseNeed({ name, amount });

describe("reading amounts", () => {
  it.each([
    ["200 g; 0.5 puszka", 200, null, { n: 0.5, unit: "puszka" }],
    ["150 g; 1 małe opakowanie", 150, null, { n: 1, unit: "opakowanie" }],
    ["100 g; 2 średnia sztuka", 100, null, { n: 2, unit: "sztuka" }],
    ["100 g (2 szt)", 100, null, { n: 2, unit: "sztuka" }],
    ["100 g (2.5 kromki)", 100, null, null],
    ["100 g; 100 g", 100, null, null],
    ["1,5 kg", 1500, null, null],
    ["100 g; 100 ml", 100, 100, null],
    ["0,5 l", null, 500, null],
    ["45 g; 3 plaster", 45, null, null],
    ["do smaku", null, null, null],
    ["2 łyżki", null, null, null],
  ])("%s", (amount, g, ml, pieces) => {
    expect(need("X", amount)).toMatchObject({ g, ml, pieces, printed: amount });
  });

  it.each(["2 x 50 g", "50-60 g", "½ puszki", "1/2 szt.", "1 000 g"])("leaves %s as text", (amount) => {
    expect(need("X", amount)).toMatchObject({ g: null, ml: null, pieces: null });
  });
});

describe("package sizes", () => {
  const can = need("Pomidory krojone w puszce", "200 g; 0.5 puszka");
  it("come from the recipes, and the user's own size wins", () => {
    expect(packSizes([can])[can.key]).toEqual({ size: 400, unit: "puszka", source: "pdf" });
    expect(packSizes([can], { [can.key]: 240 })[can.key]).toEqual({ size: 240, unit: "puszka", source: "user" });
  });
  it("are never assumed", () => {
    const spinach = need("Szpinak", "25 g; 1 garść");
    expect(packSizes([spinach])).toEqual({});
    expect(packsUsed(spinach, undefined)).toBeNull();
    expect(packSizes([spinach], { [spinach.key]: 0 })).toEqual({});
  });
  it("a small whole tomato is one tomato, not a part of a big one", () => {
    const needs = [need("Pomidor", "170 g; 1 sztuka"), need("Pomidor", "90 g; 1 mała sztuka")];
    const pack = packSizes(needs)[needs[0].key];
    expect(needs.map((n) => packsUsed(n, pack))).toEqual([1, 1]);
  });
  it("grams are counted against the size when the recipe gives no pieces", () => {
    const needs = [need("Awokado", "70 g; 0.5 sztuka"), need("Awokado", "35 g; 2 plaster")];
    expect(packsUsed(needs[1], packSizes(needs)[needs[0].key])).toBe(0.25);
  });
});

describe("leftovers", () => {
  it("are what remains of the last package", () => {
    expect([packsToBuy(0.5), packRest(0.5)]).toEqual([1, 0.5]);
    expect([packsToBuy(1), packRest(1)]).toEqual([1, 0]);
    expect([packsToBuy(0.1 + 0.2 + 0.7), packRest(0.1 + 0.2 + 0.7)]).toEqual([1, 0]);
    expect([packsToBuy(0), packRest(0)]).toEqual([0, 0]);
    expect(packsToBuy(0.01)).toBe(1);
  });
  it("shows how long each package stays open", () => {
    expect(packRuns([0.5, 0, 0.5, 0.5])).toEqual([
      { first: 0, last: 2, used: 1 },
      { first: 3, last: 3, used: 0.5 },
    ]);
    expect(packRuns([1.5, 0.5]).map((r) => [r.first, r.last])).toEqual([[0, 0], [0, 1]]);
  });
});

describe("products", () => {
  it("joins two spellings, but never lactose-free with regular", () => {
    expect(productKey("Oliwa")).toBe(productKey("Oliwa z oliwek"));
    expect(productKey("Jogurt naturalny bez laktozy")).not.toBe(productKey("Jogurt naturalny 2%"));
    expect(productKey("Masło orzechowe")).not.toBe(productKey("Masło"));
  });
  it.each([
    ["Warzywa mrożone", "Mrożonki", false],
    ["Pomidory krojone w puszce", "Puszki i słoiki", true],
    ["Pomidory suszone w zalewie", "Puszki i słoiki", false],
    ["Papryka wędzona w proszku", "Oleje i przyprawy", false],
    ["Papryka czerwona", "Warzywa i owoce", true],
    ["Masło orzechowe bez soli", "Orzechy i nasiona", false],
    ["Masło", "Nabiał i jajka", false],
    ["Łosoś atlantycki", "Mięso i ryby", true],
    ["Coś nieznanego", "Inne", false],
  ])("%s is in %s", (name, aisle, short) => {
    expect(productFacts(name)).toMatchObject({ aisle, short });
  });
});
