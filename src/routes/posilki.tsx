import { useLanguage } from "@/lib/language";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RecipeCard } from "@/components/RecipeCard";
import { ImportedRecipeCollection } from "@/components/ImportedRecipeCollection";
import {
  DEFAULT_SELECTION,
  MEAL_LABELS,
  MEAL_ORDER,
  RECIPES,
} from "@/lib/diet-data";
import { resolveMealEntry } from "@/lib/meal-entry";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { todayISO, useDay, useHydrated, useMealSlots, useDailyTarget } from "@/lib/app-store";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ALL_RECIPE_INGREDIENTS } from "@/lib/fodmap-risk";
import { Search, X, Filter, FileUp } from "lucide-react";

export const Route = createFileRoute("/posilki")({
  head: () => ({
    meta: [
      { title: "CHAPS — Posiłki — plan dnia" },
      {
        name: "description",
        content: "Posiłki dnia z rozbiciem makroskładników i możliwością zamiany.",
      },
      { property: "og:title", content: "CHAPS — Posiłki — plan dnia" },
      {
        property: "og:description",
        content: "Posiłki dnia z rozbiciem makroskładników i możliwością zamiany.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MealsPage,
});

function MealsPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const [date] = useState(todayISO());
  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState("");

  const suggestions = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    return ALL_RECIPE_INGREDIENTS.filter(
      (n) => n.toLowerCase().includes(query) && !selected.includes(n),
    ).slice(0, 8);
  }, [q, selected]);

  return (
    <AppShell
      title={t("Posiłki")}
      right={
        <Button asChild size="sm" variant="outline">
          <Link to="/import">
            <FileUp className="h-4 w-4" /> {t("Import PDF")}
          </Link>
        </Button>
      }
    >
      <div className="mb-4 space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={t("Filtruj przepisy po produkcie")}
            placeholder={t("Filtruj po produkcie (np. jajko, awokado)…")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
          />
        </div>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-2">
            {suggestions.map((s) => (
              <Button
                variant="ghost"
                key={s}
                onClick={() => {
                  setSelected((prev) => [...prev, s]);
                  setQ("");
                }}
                className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-accent"
              >
                + {s}
              </Button>
            ))}
          </div>
        )}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-xs uppercase tracking-normal text-muted-foreground">
              <Filter className="h-3 w-3" /> {t("Filtry:")}
            </span>
            {selected.map((s) => (
              <Button
                variant="ghost"
                key={s}
                onClick={() => setSelected((prev) => prev.filter((x) => x !== s))}
                className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary hover:bg-primary/20"
              >
                {s} <X className="h-3 w-3" />
              </Button>
            ))}
            <Button
              size="sm"
              variant="ghost"
              className="px-2 text-xs"
              onClick={() => setSelected([])}
            >
              {" "}
              {t("wyczy\u015B\u0107")}
            </Button>
          </div>
        )}
      </div>
      {hydrated && <Content date={date} filters={selected} />}
      <ImportedRecipeCollection filters={selected} />
    </AppShell>
  );
}

function Content({ date, filters }: { date: string; filters: string[] }) {
  const { t } = useLanguage();
  const target = useDailyTarget();
  const day = useDay(date);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const totals = useMemo(() => {
    let kcal = 0,
      protein = 0,
      fat = 0,
      carbs = 0;
    for (const cat of slots) {
      const r = resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows);
      if (r) {
        kcal += r.macros.kcal;
        protein += r.macros.protein;
        fat += r.macros.fat;
        carbs += r.macros.carbs;
      }
    }
    return { kcal, protein, fat, carbs };
  }, [day, slots, rows]);

  const matches = (recipeIngs: { name: string }[]) => {
    if (filters.length === 0) return true;
    const names = new Set(recipeIngs.map((i) => i.name.toLowerCase()));
    return filters.every((f) => Array.from(names).some((n) => n.includes(f.toLowerCase())));
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-border py-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-normal text-muted-foreground">
            {t("Zaplanowane na dzi\u015B")}
          </h2>
          <span className="text-xs text-muted-foreground">
            {totals.kcal} / {target.kcal} kcal
          </span>
        </div>
        <Progress
          aria-label={t("Kalorie zaplanowanych posiłków")}
          value={(totals.kcal / target.kcal) * 100}
          className="mt-2 h-1.5"
        />
        <div className="mt-4 grid grid-cols-3 gap-3">
          <MacroBar label={t("Białko")} value={totals.protein} target={target.protein} />
          <MacroBar label={t("Tłuszcze")} value={totals.fat} target={target.fat} />
          <MacroBar label={t("Węgle")} value={totals.carbs} target={target.carbs} />
        </div>
      </div>

      {filters.length > 0 ? (
        <FilteredResults date={date} filters={filters} />
      ) : (
        slots.map((cat) => {
          const selectedId = day.selection[cat] ?? DEFAULT_SELECTION[cat];
          const selected = resolveMealEntry(selectedId, rows);
          void matches;
          return (
            <section key={cat} className="space-y-2">
              <h3 className="px-1 text-sm font-semibold uppercase tracking-normal text-primary">
                {t(MEAL_LABELS[cat])}
              </h3>
              {selected && (
                <RecipeCard
                  recipe={selected}
                  category={cat}
                  date={date}
                  eaten={day.eaten[cat]}
                  importedRows={rows}
                />
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

function FilteredResults({ date, filters }: { date: string; filters: string[] }) {
  const { t } = useLanguage();
  const all = MEAL_ORDER.flatMap((c) => RECIPES[c].map((r) => ({ r, c })));
  const results = all.filter(({ r }) => {
    const names = r.ingredients.map((i) => i.name.toLowerCase());
    return filters.every((f) => names.some((n) => n.includes(f.toLowerCase())));
  });
  if (results.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {" "}
        {t("\u017Baden przepis nie zawiera wszystkich wybranych produkt\xF3w.")}
      </p>
    );
  }
  return (
    <section className="space-y-3">
      <h3 className="px-1 text-sm font-semibold uppercase tracking-normal text-primary">
        {" "}
        {t("Wyniki (")}
        {results.length})
      </h3>
      {results.map(({ r, c }) => (
        <RecipeCard key={r.id} recipe={r} category={c} date={date} showSwap={false} />
      ))}
    </section>
  );
}

function MacroBar({ label, value, target }: { label: string; value: number; target: number }) {
  const { t } = useLanguage();
  return (
    <div>
      <div className="flex flex-col gap-1 text-xs">
        <span className="font-medium">{t(label)}</span>
        <span className="text-muted-foreground">
          {value}/{target}g
        </span>
      </div>
      <Progress aria-label={t(label)} value={(value / target) * 100} className="mt-1 h-1" />
    </div>
  );
}
