import { useLanguage } from "@/lib/language";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  recipesFor,
  sourceFor,
  MEAL_LABELS,
  MEAL_ORDER,
  RECIPES,
  type MealCategory,
} from "@/lib/diet-data";
import {
  importedRowToRecipe,
  isImportedEntryId,
  resolveMealEntry,
  type ImportedRow,
} from "@/lib/meal-entry";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useMealSlots, actions, shiftDate, todayISO, useHydrated, useStore } from "@/lib/app-store";
import { recipeImage } from "@/lib/meal-media";
import { ChevronLeft, ChevronRight, Check, Shuffle, UtensilsCrossed } from "lucide-react";

function randomizeWeek(days: string[], slots: MealCategory[], avoidBackToBack = true) {
  const lastPicked: Partial<Record<MealCategory, string>> = {};
  for (const date of days) {
    for (const cat of slots) {
      const pool = recipesFor(cat);
      let candidates = pool;
      if (avoidBackToBack && pool.length > 1 && lastPicked[cat]) {
        candidates = pool.filter((r) => r.id !== lastPicked[cat]);
      }
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      actions.setSelection(date, cat, pick.id);
      lastPicked[cat] = pick.id;
    }
  }
}

export const Route = createFileRoute("/tydzien")({
  head: () => ({
    meta: [
      { title: "CHAPS – Plan posiłków" },
      {
        name: "description",
        content: "Zaplanuj posiłki z góry na 1–14 dni w czytelnym widoku tygodniowym.",
      },
      { property: "og:title", content: "CHAPS – Plan posiłków" },
      {
        property: "og:description",
        content: "Zaplanuj posiłki z góry na 1–14 dni w czytelnym widoku tygodniowym.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WeekPage,
});

const DOW = ["Pn", "Wt", "Śr", "Cz", "Pt", "Sb", "Nd"];

function mondayOf(iso: string): string {
  const d = new Date(iso + "T00:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Monday
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

function WeekPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const [weekStart, setWeekStart] = useState(() => mondayOf(todayISO()));
  const [span, setSpan] = useState(7);
  const slots = useMealSlots();
  const [editing, setEditing] = useState<{ date: string; cat: MealCategory } | null>(null);

  const days = useMemo(
    () => Array.from({ length: span }, (_, i) => shiftDate(weekStart, i)),
    [weekStart, span],
  );

  const rangeLabel = useMemo(() => {
    const s = new Date(days[0]);
    const e = new Date(days[days.length - 1]);
    const fmt = (d: Date) => `${d.getUTCDate()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    return `${fmt(s)} – ${fmt(e)}`;
  }, [days]);

  return (
    <AppShell title={t("Plan")} wide>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="outline"
            aria-label={t("Poprzedni zakres dni")}
            title={t("Poprzedni zakres dni")}
            onClick={() => setWeekStart(shiftDate(weekStart, -span))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-[110px] text-center text-sm font-medium">{rangeLabel}</div>
          <Button
            size="icon"
            variant="outline"
            aria-label={t("Następny zakres dni")}
            title={t("Następny zakres dni")}
            onClick={() => setWeekStart(shiftDate(weekStart, span))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex w-fit items-center gap-1 rounded-md border border-border bg-card text-sm">
          <Button
            variant="ghost"
            aria-label={t("Mniej dni")}
            disabled={span <= 1}
            onClick={() => setSpan(Math.max(1, span - 1))}
            size="icon"
            className="font-semibold"
          >
            −
          </Button>
          <span className="min-w-[48px] text-center font-medium">
            {span} {t("dni")}
          </span>
          <Button
            variant="ghost"
            aria-label={t("Więcej dni")}
            disabled={span >= 14}
            onClick={() => setSpan(Math.min(14, span + 1))}
            size="icon"
            className="font-semibold"
          >
            +
          </Button>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => randomizeWeek(days, slots, false)}
        >
          <Shuffle className="h-3.5 w-3.5" /> {t("Losuj tydzie\u0144")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-sm"
          onClick={() => setWeekStart(mondayOf(todayISO()))}
        >
          {" "}
          {t("Dzisiejszy tydzie\u0144")}
        </Button>
      </div>

      {hydrated ? (
        <WeekGrid days={days} onEdit={(date, cat) => setEditing({ date, cat })} />
      ) : (
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? `${t("Wybierz")} – ${t(MEAL_LABELS[editing.cat])}` : ""}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <PickList
              date={editing.date}
              cat={editing.cat}
              onClose={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function WeekGrid({
  days,
  onEdit,
}: {
  days: string[];
  onEdit: (date: string, cat: MealCategory) => void;
}) {
  const { t, locale: useLanguageLocale } = useLanguage();
  const today = todayISO();
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={t("Plan posiłków na wybrane dni")}
      className="-mx-5 overflow-x-auto px-5 pb-4"
    >
      <div className="min-w-full">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `100px repeat(${days.length}, minmax(124px, 1fr))` }}
        >
          <div />
          {days.map((d) => {
            const dt = new Date(d);
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`rounded-lg px-1 py-1.5 text-center text-xs ${
                  isToday ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground"
                }`}
              >
                <div className="uppercase tracking-normal">
                  {new Intl.DateTimeFormat(useLanguageLocale, {
                    weekday: "short",
                    timeZone: "UTC",
                  }).format(dt)}
                </div>
                <div className="text-sm font-semibold text-foreground">{dt.getUTCDate()}</div>
              </div>
            );
          })}

          {slots.map((cat) => (
            <MealRow key={cat} cat={cat} days={days} onEdit={onEdit} rows={rows} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MealRow({
  cat,
  days,
  onEdit,
  rows,
}: {
  cat: MealCategory;
  days: string[];
  onEdit: (date: string, cat: MealCategory) => void;
  rows: ImportedRow[];
}) {
  const { t } = useLanguage();
  return (
    <>
      <div className="sticky left-0 z-10 flex items-center bg-background pr-2 text-xs font-semibold text-foreground">
        {t(MEAL_LABELS[cat])}
      </div>
      {days.map((d) => (
        <PlanCell key={d} date={d} cat={cat} onEdit={onEdit} rows={rows} />
      ))}
    </>
  );
}

function PlanCell({
  date,
  cat,
  onEdit,
  rows,
}: {
  date: string;
  cat: MealCategory;
  onEdit: (date: string, cat: MealCategory) => void;
  rows: ImportedRow[];
}) {
  const { t } = useLanguage();
  const day = useStore((s) => s.days[date]);
  const recipeId = day?.selection[cat] ?? recipesFor(cat)[0].id;
  const eaten = day?.eaten[cat] ?? false;
  const { isLoading, isError } = useApprovedRecipes();
  const recipe = resolveMealEntry(recipeId, rows);
  // Never show another dish in place of a recipe that is missing or not loaded yet.
  const name = recipe?.name ?? t(
    isLoading ? "Wczytywanie przepisów" : isError ? "Nie udało się wczytać Twoich przepisów." : "Tego przepisu już nie ma.",
  );
  const img = !recipe || isImportedEntryId(recipeId) ? "" : recipeImage(recipe.id, cat);

  return (
    <Button
      variant="ghost"
      aria-label={`${t(MEAL_LABELS[cat])}, ${date}: ${name.replace(/\.$/, "")}. ${t("Zmień posiłek")}`}
      onClick={() => onEdit(date, cat)}
      className={`group relative overflow-hidden rounded-lg border p-0 text-left whitespace-normal h-auto justify-start flex-col items-stretch transition-colors ${
        eaten ? "border-primary/60 bg-primary/5" : "border-border bg-card hover:border-primary/40"
      }`}
    >
      <div className="relative h-20 w-full overflow-hidden bg-muted">
        {img ? (
          <img src={img} alt={name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="grid h-full w-full place-items-center text-muted-foreground">
            <UtensilsCrossed className="h-6 w-6" aria-hidden />
          </div>
        )}
        {eaten && (
          <div className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-2.5 w-2.5" />
          </div>
        )}
      </div>
      <div className="px-2.5 py-2">
        <div className="line-clamp-3 min-h-14 text-sm leading-snug">{name}</div>
        {recipe && recipe.macros.kcal > 0 && (
          <div className="mt-0.5 text-xs text-muted-foreground">{recipe.macros.kcal} kcal</div>
        )}
      </div>
    </Button>
  );
}

function PickList({
  date,
  cat,
  onClose,
}: {
  date: string;
  cat: MealCategory;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const day = useStore((s) => s.days[date]);
  const currentId = day?.selection[cat] ?? recipesFor(cat)[0].id;
  const { rows } = useApprovedRecipes();
  const [sourceCat, setSourceCat] = useState<MealCategory | "all" | "imported">(sourceFor(cat));

  const importedItems = rows.map((row) => ({ r: importedRowToRecipe(row), from: null }));
  const items = useMemo(() => {
    if (sourceCat === "imported") return importedItems;
    if (sourceCat === "all") {
      return [
        ...MEAL_ORDER.flatMap((c) => RECIPES[c].map((r) => ({ r, from: c as MealCategory | null }))),
        ...importedItems,
      ];
    }
    return RECIPES[sourceCat].map((r) => ({ r, from: sourceCat as MealCategory | null }));
  }, [sourceCat, importedItems]);

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 text-xs font-semibold text-muted-foreground">
          {" "}
          {t("Wybierz z pory dnia")}
        </div>
        <div className="flex flex-wrap gap-1">
          {(["all", ...(rows.length ? (["imported"] as const) : []), ...MEAL_ORDER] as const).map(
            (c) => {
              const active = sourceCat === c;
              const label =
                c === "all"
                  ? t("Wszystko")
                  : c === "imported"
                    ? t("Twoje przepisy z PDF")
                    : MEAL_LABELS[c];
            return (
              <Button
                variant="ghost"
                key={c}
                aria-pressed={active}
                onClick={() => setSourceCat(c)}
                className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                }`}
              >
                {t(label)}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        {items.map(({ r, from }) => {
          const active = r.id === currentId;
          const cell = isImportedEntryId(r.id) ? "" : recipeImage(r.id, from ?? cat);
          return (
            <Button
              variant="ghost"
              key={r.id}
              onClick={() => {
                actions.setSelection(date, cat, r.id);
                onClose();
              }}
              className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left whitespace-normal h-auto justify-start transition-colors ${
                active ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
              }`}
            >
              {cell ? (
                <img
                  src={cell}
                  alt={r.name}
                  className="h-14 w-14 flex-shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                  <UtensilsCrossed className="h-5 w-5" aria-hidden />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <div className="line-clamp-2 text-sm font-medium">{r.name}</div>
                </div>
                {r.macros.kcal > 0 && (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {r.macros.kcal} kcal · B {r.macros.protein}g · T {r.macros.fat}g · W{" "}
                    {r.macros.carbs}g
                  </div>
                )}
                {from && from !== cat && (
                  <div className="mt-1 inline-block rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {" "}
                    {t("z:")}
                    {t(MEAL_LABELS[from])}
                  </div>
                )}
              </div>
              {active && <Check className="h-4 w-4 flex-shrink-0 text-primary" />}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
