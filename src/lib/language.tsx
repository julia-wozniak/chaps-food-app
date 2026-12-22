import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import english from "./english.json";

export type Language = "pl" | "en";
export const LANGUAGE_STORAGE_KEY = "chaps-language";
export function normalizeLanguage(value: unknown): Language {
  return value === "en" ? "en" : "pl";
}
export function translateText(text: string, language: Language): string {
  return language === "en" ? ((english as Record<string, string>)[text] ?? text) : text;
}
const LanguageContext = createContext({
  language: "pl" as Language,
  setLanguage: (_value: Language) => {},
  t: (text: string) => text,
  locale: "pl-PL",
});
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("pl");
  useEffect(() => {
    try {
      setLanguageState(normalizeLanguage(localStorage.getItem(LANGUAGE_STORAGE_KEY)));
    } catch {
      /* Storage may be unavailable. */
    }
    const sync = (event: StorageEvent) => {
      if (event.key === LANGUAGE_STORAGE_KEY) setLanguageState(normalizeLanguage(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const setLanguage = (value: Language) => {
    setLanguageState(value);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, value);
    } catch {
      /* Keep in-memory selection. */
    }
  };
  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: (text) => translateText(text, language),
        locale: language === "en" ? "en-GB" : "pl-PL",
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
export function useLanguage() {
  return useContext(LanguageContext);
}
