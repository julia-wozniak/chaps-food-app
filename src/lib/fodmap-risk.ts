import { RATED_PRODUCTS, type FodmapProduct } from "./fodmap-data";
import { RECIPES, MEAL_ORDER, type Recipe } from "./diet-data";

export type RiskLevel = "green" | "orange" | "red" | "unknown";

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[()/,.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Exact name or approved alias only: a similar name can be a different food ("Jogurt" / "Jogurt bez laktozy"). */
export function findFodmapMatch(
  ingredientName: string,
  products: FodmapProduct[] = RATED_PRODUCTS,
): FodmapProduct | undefined {
  // "2 ząbki czosnku" names the same food as "ząbki czosnku".
  const n = normalize(ingredientName).replace(/^\d+ /, "");
  if (!n) return undefined;
  return products.find(
    (p) => p.source && p.limits && [p.name, ...(p.aliases ?? [])].some((name) => normalize(name) === n),
  );
}

/** Weight in grams, or null unless the text gives exactly one weight ("75 g", "50-75 g", "1 szt. (75 g)"). */
export function parseGrams(amount: string): number | null {
  const text = amount
    .toLowerCase()
    .trim()
    .replace(/(\d)\s(?=\d{3}(?!\d))/g, "$1")
    .replace(/^1\s+(?=\p{L})/u, "");
  // Any other number, as in "2 szt. (75 g)" or "1/2 kg", leaves the total unclear.
  const found = text.match(/^[^\d½¼¾]*(?:\d+(?:[.,]\d+)?\s*[-–]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g)(?!\p{L})[^\d½¼¾]*$/u);
  if (!found || /(^|\s)po\s/.test(text)) return null;
  const value = Number(found[1].replace(",", "."));
  return found[2] === "kg" ? value * 1000 : value;
}

export function ingredientRisk(
  ingredientName: string,
  amount: string,
  products?: FodmapProduct[],
): { level: RiskLevel; product?: FodmapProduct } {
  const product = findFodmapMatch(ingredientName, products);
  if (!product?.limits) return { level: "unknown" };
  const { lowUpTo, moderateUpTo = lowUpTo } = product.limits;
  if (moderateUpTo === 0) return { level: "red", product };
  const grams = parseGrams(amount);
  if (grams === null) return { level: "unknown", product };
  return { level: grams <= lowUpTo ? "green" : grams <= moderateUpTo ? "orange" : "red", product };
}

/** A known high ingredient always shows. Otherwise one unknown ingredient makes the recipe unknown, never low. */
export function recipeRisk(recipe: Pick<Recipe, "ingredients">, products?: FodmapProduct[]): RiskLevel {
  const levels = recipe.ingredients.map((i) => ingredientRisk(i.name, i.amount, products).level);
  if (levels.includes("red")) return "red";
  if (!levels.length || levels.includes("unknown")) return "unknown";
  return levels.includes("orange") ? "orange" : "green";
}

export const RISK_META: Record<RiskLevel, { label: string; recipeLabel?: string; emoji: string; dot: string; badge: string }> = {
  green: {
    label: "Niskie FODMAP",
    emoji: "🟢",
    dot: "bg-success",
    badge: "bg-success-soft text-success-foreground border-success/30",
  },
  orange: {
    label: "Uważaj na porcję",
    emoji: "🟡",
    dot: "bg-warning",
    badge: "bg-warning-soft text-warning-foreground border-warning/30",
  },
  red: {
    label: "Wysoki FODMAP",
    emoji: "🔴",
    dot: "bg-danger",
    badge: "bg-danger-soft text-danger-foreground border-danger/30",
  },
  unknown: {
    label: "Nie mamy danych",
    recipeLabel: "Niepełne dane FODMAP",
    emoji: "⚪",
    dot: "bg-muted-foreground/40",
    badge: "bg-muted text-muted-foreground border-border",
  },
};

// All unique ingredient names used across recipes (for product filter chips).
export const ALL_RECIPE_INGREDIENTS: string[] = (() => {
  const set = new Set<string>();
  for (const cat of MEAL_ORDER) {
    for (const r of RECIPES[cat]) {
      for (const i of r.ingredients) set.add(i.name);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "pl"));
})();
