import type { PackUnit } from "./quantities";
import type { ShoppingItem } from "./shopping";

/** 40 -> "40 g", 1250 -> "1,25 kg" */
export function weight(grams: number, locale: string, units: [string, string] = ["g", "kg"]): string {
  const big = grams >= 1000;
  const value = big ? grams / 1000 : grams;
  const text = value.toLocaleString(locale, { maximumFractionDigits: big ? 2 : grams < 10 ? 1 : 0 });
  return `${text}\u00a0${units[big ? 1 : 0]}`;
}

const FORMS: Record<PackUnit, [one: string, few: string, many: string]> = {
  puszka: ["puszka", "puszki", "puszek"],
  opakowanie: ["opakowanie", "opakowania", "opakowań"],
  sztuka: ["sztuka", "sztuki", "sztuk"],
};

/** "2 puszki", "5 puszek" */
export function packCount(count: number, unit: PackUnit, t: (text: string) => string): string {
  const [one, few, many] = FORMS[unit];
  const rule = new Intl.PluralRules("pl").select(count);
  return `${count}\u00a0${t(rule === "one" ? one : rule === "few" ? few : many)}`;
}

/** "1 puszka po 400 g · potrzeba 200 g", or just "50 g" when the package isn't known. */
export function shoppingAmount(
  { buy, g, ml, asPrinted }: ShoppingItem,
  t: (text: string) => string,
  locale: string,
): string {
  const needed = [
    g > 0 && weight(g, locale),
    ml > 0 && weight(ml, locale, ["ml", "l"]),
    ...asPrinted,
  ].filter(Boolean);
  if (!buy) return needed.join(" + ");
  const count = packCount(buy.count, buy.unit, t);
  if (buy.unit === "sztuka") return [count, ...needed].join(" · ");
  const exact = g > 0 && Math.abs(buy.count * buy.size - g) < 1;
  return `${count} ${t("po")} ${weight(buy.size, locale)}${
    exact || !needed.length ? "" : ` · ${t("potrzeba")} ${needed.join(" + ")}`
  }`;
}
