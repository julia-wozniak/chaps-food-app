/** Any of these means a plain multiplication could give a wrong amount: "2 x 50 g", "1/2 szt.", "3% tłuszczu", "B12", "1 000 g". */
export const UNCLEAR = /[½¼¾%×/]|\d\s*x\s*\d|\p{L}\d|\d \d{3}(?!\d)/iu;

/**
 * Multiplies the amounts printed in a recipe, e.g. "40 g; 2 łyżki" for 2 portions is "80 g; 4 łyżki".
 * When the text can't be multiplied safely it stays as printed, followed by "× 2". Nothing is guessed.
 */
export function scaleAmount(printed: string, portions: number): string {
  // Some PDFs print the weight twice: "100 g; 100 g".
  const parts = printed.split(";").map((part) => part.trim());
  const amount = parts.length === 2 && parts[0] === parts[1] ? parts[0] : printed;
  if (portions === 1 || !amount.trim()) return amount;
  const suffix = `${amount} × ${portions}`;
  if (UNCLEAR.test(amount)) return suffix;
  if (!/\d/.test(amount)) return /smaku|uznania|opcjonaln/i.test(amount) ? amount : suffix;
  return amount.replace(/\d+(?:([.,])\d+)?/g, (number, separator: string | undefined) => {
    const value = Math.round(Number(number.replace(",", ".")) * portions * 100) / 100;
    return String(value).replace(".", separator ?? ",");
  });
}

/** PDF steps often start with their own number. The screens already number them, so "4. Dodać" is "Dodać". */
export function stepText(step: string, index: number): string {
  const own = step.match(/^\s*(\d+)[.)]\s+(?=\p{L})/u);
  return own && Number(own[1]) === index + 1 ? step.slice(own[0].length) : step;
}

export type StepTimer = { label: string; seconds: number };

const LONGEST_TIMER = 3 * 3600;

/** Cooking times written in a step. A range such as "10-15 minut" counts down the longer time. */
export function stepTimers(step: string): StepTimer[] {
  const found =
    /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(min|godz|h|sek)(\p{L}*)/giu;
  const timers: StepTimer[] = [];
  for (const [, from, to, unit, rest] of step.matchAll(found)) {
    const key = unit.toLowerCase();
    if (key === "h" && rest) continue;
    const size = key === "min" ? 60 : key === "sek" ? 1 : 3600;
    const seconds = Math.round(Number((to ?? from).replace(",", ".")) * size);
    if (seconds <= 0 || seconds > LONGEST_TIMER || timers.some((t) => t.seconds === seconds))
      continue;
    const short = key === "godz" ? "godz." : key === "sek" ? "s" : key;
    timers.push({ label: `${to ? `${from}–${to}` : from} ${short}`, seconds });
  }
  return timers;
}

/** True when a step mentions a number other than a time or temperature, so probably an amount. */
export function mentionsAmount(step: string): boolean {
  return /\d/.test(
    step.replace(/\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:min|godz|sek|h\b|°|st\.|stopni)/giu, ""),
  );
}

/** 75 -> "1:15", 3661 -> "1:01:01" */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(s / 60);
  return minutes < 60
    ? `${minutes}:${pad(s % 60)}`
    : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(s % 60)}`;
}
