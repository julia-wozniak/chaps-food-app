import { UNCLEAR } from "./portions";
import { productKey } from "./product-facts";

export type PackUnit = "puszka" | "opakowanie" | "sztuka";

/** What the recipe prints for one ingredient, read by code. Anything unclear stays as text and is never guessed. */
export type Need = {
  key: string;
  name: string;
  printed: string;
  g: number | null;
  ml: number | null;
  /** "0,5 puszka" is { n: 0.5, unit: "puszka" }. */
  pieces: { n: number; unit: PackUnit } | null;
};

const number = (text: string) => Number(text.replace(",", "."));
const WEIGHT = /^(\d+(?:[.,]\d+)?)\s*(kg|dag|g|ml|l)(?!\p{L})/iu;
const COUNT = /^(\d+(?:[.,]\d+)?)\s+(?:\p{L}+\s+)*?(puszk|opakowa|sztuk|szt(?!\p{L}))/iu;
const UNITS: Record<string, PackUnit> = {
  puszk: "puszka",
  opakowa: "opakowanie",
  sztuk: "sztuka",
  szt: "sztuka",
};

export function parseNeed({ name, amount }: { name: string; amount: string }): Need {
  const need: Need = { key: productKey(name), name: name.trim(), printed: amount.trim(), g: null, ml: null, pieces: null };
  if (UNCLEAR.test(amount) || /\d\s*[-–]\s*\d/.test(amount)) return need;
  for (const part of amount.split(/[;()]/).map((p) => p.trim())) {
    const weight = part.match(WEIGHT);
    if (weight) {
      const unit = weight[2].toLowerCase();
      const value = number(weight[1]) * (unit === "kg" || unit === "l" ? 1000 : unit === "dag" ? 10 : 1);
      if (unit === "ml" || unit === "l") need.ml ??= value;
      else need.g ??= value;
      continue;
    }
    const count = part.match(COUNT);
    if (count && number(count[1]) > 0)
      need.pieces ??= { n: number(count[1]), unit: UNITS[count[2].toLowerCase()] };
  }
  return need;
}

/** One package or piece. The size is in grams. */
export type Pack = { size: number; unit: PackUnit; source: "pdf" | "user" };
export type Packs = Record<string, Pack>;

/**
 * Sizes come from recipes that print both, e.g. "200 g; 0.5 puszka" is a 400 g can, or from the user,
 * whose own size wins. A product with neither has no size, and nothing is assumed about its leftovers.
 */
export function packSizes(needs: Need[], own: Record<string, number> = {}): Packs {
  const seen: Record<string, { unit: PackUnit; g: number; n: number }> = {};
  for (const { key, g, pieces } of needs) {
    if (!g || !pieces) continue;
    const entry = (seen[key] ??= { unit: pieces.unit, g: 0, n: 0 });
    if (entry.unit !== pieces.unit) continue;
    entry.g += g;
    entry.n += pieces.n;
  }
  const packs: Packs = {};
  for (const [key, { unit, g, n }] of Object.entries(seen))
    packs[key] = { size: Math.round(g / n), unit, source: "pdf" };
  for (const [key, size] of Object.entries(own))
    if (Number.isFinite(size) && size > 0)
      packs[key] = { size, unit: packs[key]?.unit ?? "opakowanie", source: "user" };
  return packs;
}

/** How many packages one recipe portion uses, or null when that can't be worked out. */
export function packsUsed(need: Need, pack: Pack | undefined): number | null {
  if (!pack) return null;
  if (pack.source === "pdf" && need.pieces?.unit === pack.unit) return need.pieces.n;
  return need.g === null ? null : need.g / pack.size;
}

/** Less than this part of a package counts as used up: recipes round their weights. */
export const TRACE = 0.05;

export function packsToBuy(used: number): number {
  return Math.max(used > 0 ? 1 : 0, Math.ceil(used - TRACE));
}

export function packRest(used: number): number {
  const rest = packsToBuy(used) - used;
  return rest < TRACE ? 0 : rest;
}

/** For packages opened one after another: the first and the last day each one is used. */
export function packRuns(perDay: ArrayLike<number>): { first: number; last: number; used: number }[] {
  const runs: { first: number; last: number; used: number }[] = [];
  let run: { first: number; last: number; used: number } | null = null;
  for (let day = 0; day < perDay.length; day++) {
    let left = perDay[day];
    while (left > TRACE / 2) {
      if (!run || run.used > 1 - TRACE / 2) runs.push((run = { first: day, last: day, used: 0 }));
      const part = Math.min(left, 1 - run.used);
      run.used += part;
      run.last = day;
      left -= part;
    }
  }
  return runs;
}
