export type ReminderSettings = {
  meals: boolean;
  water: boolean;
  mealTimes: string[];
  waterMinutes: number;
  start: string;
  end: string;
};
export const DEFAULT_REMINDERS: ReminderSettings = {
  meals: false,
  water: false,
  mealTimes: ["08:00", "11:00", "14:00", "17:00", "19:00"],
  waterMinutes: 60,
  start: "08:00",
  end: "21:00",
};
export function dueReminders(
  settings: ReminderSettings,
  date: Date,
  mealsPerDay: number,
  eatenCount: number,
  hydration: number,
  target: number,
) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const toMinutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const start = toMinutes(settings.start),
    end = toMinutes(settings.end);
  return {
    meal:
      settings.meals &&
      eatenCount < mealsPerDay &&
      settings.mealTimes.slice(0, mealsPerDay).includes(time),
    water:
      settings.water &&
      hydration < target &&
      minutes >= start &&
      minutes <= end &&
      (minutes - start) % settings.waterMinutes === 0,
  };
}
