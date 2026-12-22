import { describe, expect, it } from "vitest";
import { normalizeLanguage, translateText } from "./language";

describe("interface language", () => {
  it("supports English selection", () => {
    expect(normalizeLanguage("en")).toBe("en");
  });
  it("defaults to Polish for missing or unsupported preferences", () => {
    expect(normalizeLanguage(null)).toBe("pl");
    expect(normalizeLanguage("fr")).toBe("pl");
  });
  it("does not transform original recipe content", () => {
    expect(translateText("Jajko kurze 100 g (2 szt)", "en")).toBe("Jajko kurze 100 g (2 szt)");
  });
});
