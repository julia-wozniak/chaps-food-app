import { describe, expect, it } from "vitest";
import { DEFAULT_REMINDERS, dueReminders } from "./reminders";
describe("reminder rules", () => {
  const date = new Date(2030, 0, 1, 8, 0);
  it("does not notify before opt-in", () => {
    expect(dueReminders(DEFAULT_REMINDERS, date, 4, 0, 0, 2000)).toEqual({
      meal: false,
      water: false,
    });
  });
  it("notifies for scheduled meals and water when enabled", () => {
    expect(
      dueReminders({ ...DEFAULT_REMINDERS, meals: true, water: true }, date, 4, 0, 0, 2000),
    ).toEqual({ meal: true, water: true });
  });
  it("stops reminders when daily targets are met", () => {
    expect(
      dueReminders({ ...DEFAULT_REMINDERS, meals: true, water: true }, date, 4, 4, 2000, 2000),
    ).toEqual({ meal: false, water: false });
  });
});
