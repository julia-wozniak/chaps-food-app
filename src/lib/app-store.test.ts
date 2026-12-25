import { beforeEach, describe, expect, it, vi } from "vitest";
import { actions, applyStoredDays, getDay, getStoredDays, mealKey } from "./app-store";
import { DEFAULT_SELECTION } from "./diet-data";

beforeEach(() => applyStoredDays({}));

describe("putting a whole plan in the store", () => {
  it("changes only the given meals and can be undone without losing what happened since", () => {
    actions.setSelection("2026-12-28", "obiad", "ob3");
    actions.setEaten("2026-12-28", "sniadanie", true);
    const undo = actions.applyPlan({ "2026-12-28": { obiad: "ob5" }, "2026-12-29": { kolacja: "ko2" } });
    expect(getDay("2026-12-28").selection.obiad).toBe("ob5");
    expect(getDay("2026-12-28").eaten.sniadanie).toBe(true);
    expect(getDay("2026-12-29").selection).toEqual({ ...DEFAULT_SELECTION, kolacja: "ko2" });

    actions.addHydration("2026-12-28", 250);
    undo();
    expect(getDay("2026-12-28").selection.obiad).toBe("ob3");
    expect(getDay("2026-12-28").hydration).toBe(250);
    expect(getDay("2026-12-29").selection).toEqual(DEFAULT_SELECTION);
  });

  it("makes no journal entry for a day it doesn't change", () => {
    actions.applyPlan({ "2026-12-21": {}, "2026-12-28": { obiad: "ob5" } });
    expect(Object.keys(getStoredDays())).toEqual(["2026-12-28"]);
  });

  it("tells listeners once, so the journal is saved once", async () => {
    const { subscribeStoreChanges } = await import("./app-store");
    const listener = vi.fn();
    const stop = subscribeStoreChanges(listener);
    actions.applyPlan({ "2026-12-28": { obiad: "ob5" }, "2026-12-29": { obiad: "ob4" } });
    stop();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(Object.keys(getStoredDays())).toHaveLength(2);
  });

  it("names a meal of a day the same way everywhere", () => {
    expect(mealKey("2026-12-28", "obiad")).toBe("2026-12-28|obiad");
  });
});
