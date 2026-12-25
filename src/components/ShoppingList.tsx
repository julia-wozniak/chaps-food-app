import { useEffect, useMemo, useState } from "react";
import { Chapsik } from "@/components/Brand";
import { MissingMeal } from "@/components/MissingMeal";
import { Progress } from "@/components/ui/progress";
import { useDay, useMealSlots, useStore } from "@/lib/app-store";
import { DEFAULT_SELECTION, MEAL_LABELS } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { resolveMealEntry } from "@/lib/meal-entry";
import { scaleAmount } from "@/lib/portions";

/** Ingredients of one day's meals. Ticks are kept on this device. */
export function ShoppingList({ date }: { date: string }) {
  const { t } = useLanguage();
  const day = useDay(date);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const people = useStore((s) => s.people);
  const items = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const cat of slots) {
      const recipe = resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows);
      if (!recipe) continue;
      for (const ing of recipe.ingredients) {
        const amounts = map.get(ing.name) ?? [];
        amounts.push(`${scaleAmount(ing.amount, people)} (${t(MEAL_LABELS[cat])})`);
        map.set(ing.name, amounts);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], "pl"));
  }, [day, slots, rows, people, t]);

  const missing = slots.filter(
    (cat) => !resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows),
  );

  const storageKey = `chaps-shopping-${date}`;
  const [checked, setChecked] = useState<string[]>([]);
  useEffect(() => {
    try {
      setChecked(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
    } catch {
      setChecked([]);
    }
  }, [storageKey]);
  const toggle = (name: string) =>
    setChecked((prev) => {
      const next = prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name];
      localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });

  const bought = items.filter(([name]) => checked.includes(name));
  const left = items.filter(([name]) => !checked.includes(name));
  const row = ([name, amounts]: [string, string[]], done: boolean) => (
    <li key={name} className="border-b border-border">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2.5">
        <input
          type="checkbox"
          checked={done}
          onChange={() => toggle(name)}
          className="size-6 shrink-0 accent-primary"
        />
        <span className={`min-w-0 ${done ? "text-muted-foreground line-through" : ""}`}>
          <span className="block font-medium">{name}</span>
          <span className="block text-sm text-muted-foreground">{amounts.join(" · ")}</span>
        </span>
      </label>
    </li>
  );

  return (
    <div>
      {missing.length > 0 && (
        <div className="mb-5 space-y-3">
          {missing.map((cat) => (
            <MissingMeal key={cat} category={cat} />
          ))}
        </div>
      )}
      <p role="status" className="mb-2 text-sm text-muted-foreground">
        {t("Kupione:")} {bought.length} / {items.length}
        {people > 1 && `. ${t("Ilości dla osób:")} ${people}`}
      </p>
      <Progress
        aria-label={t("Kupione produkty")}
        value={items.length ? (bought.length / items.length) * 100 : 0}
      />
      {items.length > 0 && left.length === 0 && (
        <div className="mt-6 rounded-2xl bg-highlight-soft px-6 pt-6 text-center">
          <h2 className="text-xl">{t("Wszystko w koszyku.")}</h2>
          <Chapsik className="mx-auto mt-2 w-44" />
        </div>
      )}
      <ul className="mt-3">{left.map((item) => row(item, false))}</ul>
      {bought.length > 0 && (
        <>
          <h2 className="mt-6 text-lg">{t("Kupione")}</h2>
          <ul>{bought.map((item) => row(item, true))}</ul>
        </>
      )}
    </div>
  );
}
