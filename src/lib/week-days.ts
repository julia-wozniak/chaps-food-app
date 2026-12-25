import { shiftDate } from "./app-store";

export function mondayOf(date: string): string {
  return shiftDate(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** The seven days, Monday first, of the week this date is in. */
export function weekOf(date: string): string[] {
  const monday = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => shiftDate(monday, i));
}

const format = (date: string, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(date));

export const weekdayName = (date: string, locale: string) => format(date, locale, { weekday: "long" });
export const weekdayShort = (date: string, locale: string) =>
  format(date, locale, { weekday: "short" }).slice(0, 2);
export const fullDate = (date: string, locale: string) => format(date, locale, { dateStyle: "full" });
export const dayAndMonth = (date: string, locale: string) =>
  format(date, locale, { day: "numeric", month: "short" });
