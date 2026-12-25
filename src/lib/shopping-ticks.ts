import { useCallback, useMemo, useState } from "react";
import { productKey } from "./product-facts";

const storageKey = (date: string) => `chaps-shopping-${date}`;

function read(date: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(date)) ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** What was bought for each day, kept on this device. Older ticks hold names, newer ones product keys. */
export function useShoppingTicks(dates: string[]) {
  const [version, setVersion] = useState(0);
  const span = dates.join();
  const bought = useMemo(
    () =>
      new Set(
        span
          .split(",")
          .filter(Boolean)
          .flatMap((date) => read(date).map((name) => `${date}|${productKey(name)}`)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [span, version],
  );
  const isBought = useCallback((key: string, date: string) => bought.has(`${date}|${key}`), [bought]);
  const setBought = (key: string, days: string[], value: boolean) => {
    for (const date of new Set(days)) {
      const others = read(date).filter((name) => productKey(name) !== key);
      try {
        localStorage.setItem(storageKey(date), JSON.stringify(value ? [...others, key] : others));
      } catch {}
    }
    setVersion((v) => v + 1);
  };
  return { isBought, setBought };
}
