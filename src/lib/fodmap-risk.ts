import { FODMAP_PRODUCTS, type FodmapProduct } from "./fodmap-data";
import { RECIPES, MEAL_ORDER, type MealCategory, type Recipe } from "./diet-data";

export type RiskLevel = "green" | "orange" | "red" | "unknown";

const RISK_ORDER: Record<RiskLevel, number> = { unknown: 0, green: 1, orange: 2, red: 3 };

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[()/,.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Precompute normalized product entries once, sorted by length desc for greedy match.
const NORM_PRODUCTS: { norm: string; product: FodmapProduct }[] = FODMAP_PRODUCTS.map((p) => ({
  norm: normalize(p.name.replace(/\s*\(.*?\)\s*/g, " ")),
  product: p,
})).sort((a, b) => b.norm.length - a.norm.length);

export function classifyProduct(p: FodmapProduct): RiskLevel {
  if (p.green && !p.red) return "green";
  if (p.green && p.red) return "orange"; // safe portion exists but exceeding it is risky
  if (p.orange && !p.green) return "orange";
  if (p.red && !p.green && !p.orange) return "red";
  return "unknown";
}

export function findFodmapMatch(ingredientName: string): FodmapProduct | undefined {
  const n = normalize(ingredientName);
  if (!n) return undefined;
  // find product whose name is a substring of ingredient or vice versa
  for (const { norm, product } of NORM_PRODUCTS) {
    if (!norm) continue;
    if (n.includes(norm) || norm.includes(n)) return product;
  }
  return undefined;
}

export function ingredientRisk(ingredientName: string): { level: RiskLevel; product?: FodmapProduct } {
  const product = findFodmapMatch(ingredientName);
  if (!product) return { level: "unknown" };
  return { level: classifyProduct(product), product };
}

export function recipeRisk(recipe: Pick<Recipe, "ingredients">): RiskLevel {
  let worst: RiskLevel = "unknown";
  for (const ing of recipe.ingredients) {
    const { level } = ingredientRisk(ing.name);
    if (RISK_ORDER[level] > RISK_ORDER[worst]) worst = level;
  }
  return worst;
}

export const RISK_META: Record<RiskLevel, { label: string; emoji: string; dot: string; badge: string }> = {
  green: {
    label: "Bezpieczny",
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
    label: "Brak danych",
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
