import { describe, expect, it } from "vitest";
import { packCount, shoppingAmount, weight } from "./amounts";
import type { ShoppingItem } from "./shopping";
import { mondayOf, weekOf } from "./week-days";

const t = (text: string) => text;
const plain = (text: string) => text.replace(/\u00a0/g, " ");
const item = (rest: Partial<ShoppingItem>): ShoppingItem => ({
  key: "x", name: "X", g: 0, ml: 0, asPrinted: [], buy: null, uses: [], ...rest,
});
const text = (rest: Partial<ShoppingItem>) => plain(shoppingAmount(item(rest), t, "pl-PL"));

describe("amounts on screen", () => {
  it("weights", () => {
    expect([2.5, 40, 1250].map((g) => plain(weight(g, "pl-PL")))).toEqual(["2,5 g", "40 g", "1,25 kg"]);
  });
  it("Polish plurals", () => {
    expect([1, 2, 5, 12, 22].map((n) => plain(packCount(n, "puszka", t)))).toEqual([
      "1 puszka", "2 puszki", "5 puszek", "12 puszek", "22 puszki",
    ]);
  });
  it("one line for the shopping list", () => {
    expect(text({ g: 400, buy: { count: 1, unit: "puszka", size: 400 } })).toBe("1 puszka po 400 g");
    expect(text({ g: 600, buy: { count: 2, unit: "puszka", size: 400 } })).toBe("2 puszki po 400 g · potrzeba 600 g");
    expect(text({ g: 410, buy: { count: 3, unit: "sztuka", size: 138 } })).toBe("3 sztuki · 410 g");
    expect(text({ g: 50, asPrinted: ["2 łyżki"] })).toBe("50 g + 2 łyżki");
    expect(text({ asPrinted: ["do smaku"] })).toBe("do smaku");
  });
  it("weeks start on Monday", () => {
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
    expect(weekOf("2026-12-31").at(-1)).toBe("2027-01-03");
  });
});
