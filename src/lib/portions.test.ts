import { describe, expect, it } from "vitest";
import { formatCountdown, mentionsAmount, scaleAmount, stepText, stepTimers } from "./portions";

describe("scaleAmount", () => {
  it("keeps the printed text for one portion", () => {
    expect(scaleAmount("1/2 szt. (75 g)", 1)).toBe("1/2 szt. (75 g)");
  });
  it.each([
    ["40 g; 2 łyżka", 2, "80 g; 4 łyżka"],
    ["100 g (2.5 kromki)", 2, "200 g (5 kromki)"],
    ["0,5 puszka", 3, "1,5 puszka"],
    ["200 g; 0.5 puszka", 3, "600 g; 1.5 puszka"],
    ["50-75 g", 2, "100-150 g"],
    ["1000 g", 2, "2000 g"],
    ["100 g; 100 g", 1, "100 g"],
    ["100 g; 100 g", 2, "200 g"],
  ])("multiplies %s by %i", (amount, portions, result) =>
    expect(scaleAmount(amount, portions)).toBe(result),
  );
  it.each(["2 x 50 g", "1/2 kg", "½ szt.", "1 000 g", "mleko 2%", "garść", "2 × 50 g"])(
    "doesn't guess at %s",
    (amount) => expect(scaleAmount(amount, 2)).toBe(`${amount} × 2`),
  );
  it.each(["do smaku", "", "wg uznania"])("leaves %j alone", (amount) =>
    expect(scaleAmount(amount, 4)).toBe(amount),
  );
});

describe("stepTimers", () => {
  it.each([
    ["Piec około 10-15 minut.", [{ label: "10–15 min", seconds: 900 }]],
    ["przez ok. 3 - 4 minuty", [{ label: "3–4 min", seconds: 240 }]],
    ["Gotuj 1 godzinę.", [{ label: "1 godz.", seconds: 3600 }]],
    ["Duś 1,5 h.", [{ label: "1,5 h", seconds: 5400 }]],
    ["Podpiec 1 minutę, potem 5 min.", [{ label: "1 min", seconds: 60 }, { label: "5 min", seconds: 300 }]],
    ["Dodaj 2 herbatniki i 180 g mąki, piec w 180 stopniach.", []],
    ["Odstaw na 12 godzin.", []],
  ])("%s", (step, timers) => expect(stepTimers(step)).toEqual(timers));
});

it("drops only the step's own number", () => {
  expect(stepText("4. Dodać mleko.", 3)).toBe("Dodać mleko.");
  expect(stepText("2 łyżki oleju rozgrzać.", 1)).toBe("2 łyżki oleju rozgrzać.");
  expect(stepText("4. Dodać mleko.", 0)).toBe("4. Dodać mleko.");
});

it("tells amounts from times and temperatures", () => {
  expect(mentionsAmount("Piec 10 - 15 minut w 180 stopniach.")).toBe(false);
  expect(mentionsAmount("Dodać 2 łyżki oleju i smażyć 5 min.")).toBe(true);
});

it("formats a countdown", () => {
  expect([75, 0, -3, 3661].map(formatCountdown)).toEqual(["1:15", "0:00", "0:00", "1:01:01"]);
});
