import { z } from "zod";

export const profileSettingsSchema = z.object({
  kcalTarget: z.number().int().min(800).max(6000),
  mealsPerDay: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  hydrationTarget: z.number().int().min(100).max(10000),
  targetWeight: z.number().min(20).max(500),
});
export type ProfileSettings = z.infer<typeof profileSettingsSchema>;