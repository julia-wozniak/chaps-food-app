import { describe, expect, it } from "vitest";
import { profileSettingsSchema } from "./profile-settings";

const base = { kcalTarget: 1900, mealsPerDay: 4, hydrationTarget: 2000, targetWeight: 65 };
describe("profile settings", () => {
  it("allows only three, four or five meals", () => {
    for (const mealsPerDay of [3, 4, 5]) expect(profileSettingsSchema.parse({ ...base, mealsPerDay }).mealsPerDay).toBe(mealsPerDay);
    expect(profileSettingsSchema.safeParse({ ...base, mealsPerDay: 2 }).success).toBe(false);
  });
  it("preserves the calorie target and existing limits", () => {
    expect(profileSettingsSchema.parse({ ...base, kcalTarget: 2200 }).kcalTarget).toBe(2200);
    expect(profileSettingsSchema.safeParse({ ...base, kcalTarget: 799 }).success).toBe(false);
    expect(profileSettingsSchema.safeParse({ ...base, kcalTarget: 6001 }).success).toBe(false);
  });
});