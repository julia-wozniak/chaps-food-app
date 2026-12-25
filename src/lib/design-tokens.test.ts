import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../styles.css", import.meta.url)), "utf8");
const token = (name: string) => {
  const hex = css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`Missing token --${name}`);
  return hex;
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("design tokens meet WCAG AA", () => {
  it.each([
    ["foreground", "background"], ["foreground", "card"], ["foreground", "muted"],
    ["muted-foreground", "background"], ["muted-foreground", "card"], ["muted-foreground", "muted"],
    ["primary-foreground", "primary"], ["primary", "background"], ["primary", "card"], ["primary", "secondary"],
    ["secondary-foreground", "secondary"], ["destructive-foreground", "destructive"], ["brand", "background"],
    ["success-foreground", "success-soft"], ["warning-foreground", "warning-soft"], ["danger-foreground", "danger-soft"],
    ["nodata-foreground", "nodata-soft"], ["source-foreground", "source-soft"], ["ai-foreground", "ai-soft"],
    ["background", "primary"], ["foreground", "highlight"], ["foreground", "highlight-soft"], ["background", "foreground"],
  ])("text %s on %s", (text, surface) => expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5));
  it.each([
    ["input", "background"], ["input", "card"], ["ring", "background"],
    ["macro-protein", "muted"], ["macro-fat", "muted"], ["macro-carbs", "muted"],
  ])("control %s on %s", (part, surface) => expect(contrast(part, surface)).toBeGreaterThanOrEqual(3));
});
