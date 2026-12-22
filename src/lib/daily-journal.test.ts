import { describe, expect, it } from "vitest";
import { addDrink, removeDrink, summarizeDay } from "./daily-journal";
import { getDay } from "./app-store";
describe("daily account journal", () => {
  it("adds tea without losing the drink type", () => {
    const day = addDrink(getDay("2030-01-01"), {
      id: "tea-1",
      type: "tea",
      ml: 250,
      time: "10:00",
    });
    expect(day.hydration).toBe(250);
    expect(day.drinks?.[0].type).toBe("tea");
  });
  it("undo only removes the selected drink type", () => {
    let day = addDrink(getDay("2030-01-01"), { id: "tea-1", type: "tea", ml: 250, time: "10:00" });
    day = addDrink(day, { id: "water-1", type: "water", ml: 250, time: "11:00" });
    day = removeDrink(day, "tea", 500);
    expect(day.hydration).toBe(250);
    expect(day.drinks?.map((d) => d.type)).toEqual(["water"]);
  });
  it("history counts eaten meals against the recorded target", () => {
    const state = getDay("2030-01-01");
    const targets = {
      kcalTarget: 1900,
      mealsPerDay: 3 as const,
      hydrationTarget: 2000,
      targetWeight: 65,
    };
    const summary = summarizeDay({
      state: { ...state, eaten: { ...state.eaten, sniadanie: true } },
      targets,
    });
    expect(summary.count).toBe(1);
    expect(summary.meals).toBe(3);
    expect(summary.kcal).toBe(457);
  });
  it("counts an imported dish through the supplied resolver", () => {
    const state = getDay("2030-01-01");
    const targets = {
      kcalTarget: 1900,
      mealsPerDay: 3 as const,
      hydrationTarget: 2000,
      targetWeight: 65,
    };
    const summary = summarizeDay(
      {
        state: {
          ...state,
          selection: { ...state.selection, sniadanie: "pdf:abc" },
          eaten: { ...state.eaten, sniadanie: true },
        },
        targets,
      },
      (id) => (id === "pdf:abc" ? 412 : null),
    );
    expect(summary.count).toBe(1);
    expect(summary.kcal).toBe(412);
  });
});
