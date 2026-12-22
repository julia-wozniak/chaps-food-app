export type ThemeId = "blush-lavender" | "warm-sand" | "sage-cream" | "ocean-deep" | "noir-gold";

export const THEMES: { id: ThemeId; name: string; className: string; colors: string[] }[] = [
  { id: "blush-lavender", name: "CHAPS Forest", className: "", colors: ["#f5f0e6", "#dfe6cf", "#7d9155", "#30553f"] },
  { id: "warm-sand", name: "Warm Sand", className: "theme-warm-sand", colors: ["#faf8f5", "#f0ebe3", "#c9b99a", "#8b7355"] },
  { id: "sage-cream", name: "Sage & Cream", className: "theme-sage-cream", colors: ["#f5f0e8", "#dce5d4", "#a8c0a0", "#7d9b76"] },
  { id: "ocean-deep", name: "Ocean Deep", className: "theme-ocean-deep", colors: ["#e8f4f6", "#cbe4ea", "#2d8a9e", "#0c2340"] },
  { id: "noir-gold", name: "Noir & Gold", className: "theme-noir-gold", colors: ["#f7f5f0", "#e6e0d2", "#c9a84c", "#1a1a1a"] },
];

const STORAGE_KEY = "fodmap-theme";

export function applyTheme(id: ThemeId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  THEMES.forEach((t) => t.className && root.classList.remove(t.className));
  const cls = THEMES.find((t) => t.id === id)?.className;
  if (cls) root.classList.add(cls);
}

export function saveTheme(id: ThemeId) {
  applyTheme(id);
  try { localStorage.setItem(STORAGE_KEY, id); } catch {}
}

export function loadTheme(): ThemeId {
  try {
    const v = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (v && THEMES.some((t) => t.id === v)) return v;
  } catch {}
  return "blush-lavender";
}
