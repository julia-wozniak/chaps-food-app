import { useLanguage } from "@/lib/language";
import { DrinkTracker } from "@/components/DrinkTracker";
import { useJournalStatus } from "@/components/DailyJournalSync";
import { useAuthState } from "@/lib/auth-state";
import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RecipeCard } from "@/components/RecipeCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  DEFAULT_SELECTION,
  MEAL_LABELS,
  MEAL_ORDER,
  RECIPES,
} from "@/lib/diet-data";
import { resolveMealEntry } from "@/lib/meal-entry";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import {
  useMealSlots,
  useDailyTarget,
  actions,
  shiftDate,
  todayISO,
  useDay,
  useHydrated,
  useStore,
} from "@/lib/app-store";
import {
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flame,
  ShoppingBasket,
  Plus,
  Minus,
  Activity,
} from "lucide-react";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "CHAPS — Dziś — Twój jadłospis Low FODMAP",
      },
      {
        name: "description",
        content: "Twój dzienny plan posiłków, cele kalorii, nawodnienie i samopoczucie w CHAPS.",
      },
      {
        property: "og:title",
        content: "CHAPS — Dziś — Twój jadłospis Low FODMAP",
      },
      {
        property: "og:description",
        content: "Twój dzienny plan posiłków, cele kalorii, nawodnienie i samopoczucie w CHAPS.",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
  }),
  component: TodayPage,
});
function TodayPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const [date, setDate] = useState(todayISO());
  return (
    <AppShell title={t("Dziś")}>
      <DateStrip date={date} setDate={setDate} />
      {hydrated && <DayContent date={date} />}
    </AppShell>
  );
}
function DateStrip({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { t, locale } = useLanguage();
  const days = useMemo(() => {
    const arr: string[] = [];
    for (let i = -3; i <= 3; i++) arr.push(shiftDate(date, i));
    return arr;
  }, [date]);
  const fmt = new Intl.DateTimeFormat(useLanguage().locale, {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <div className="mb-5 grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("Poprzedni dzień")}
        title={t("Poprzedni dzień")}
        onClick={() => setDate(shiftDate(date, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div className="grid min-w-0 grid-cols-7 gap-1 overflow-x-auto">
        {days.map((d) => {
          const active = d === date;
          const parts = fmt.formatToParts(new Date(d));
          const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
          const day = parts.find((p) => p.type === "day")?.value ?? "";
          return (
            <Button
              variant="ghost"
              key={d}
              onClick={() => setDate(d)}
              aria-pressed={active}
              aria-label={new Intl.DateTimeFormat(fmt.resolvedOptions().locale, {
                dateStyle: "full",
                timeZone: "UTC",
              }).format(new Date(d))}
              className={`flex min-w-0 flex-col items-center gap-0 rounded-md px-0 py-2 text-xs transition-colors ${active ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent"}`}
            >
              <span className="uppercase">{weekday.slice(0, 2)}</span>
              <span className="text-base font-semibold">{day}</span>
            </Button>
          );
        })}
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("Następny dzień")}
        title={t("Następny dzień")}
        onClick={() => setDate(shiftDate(date, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
function DayContent({ date }: { date: string }) {
  const { userId } = useAuthState();
  const { status: journalStatus } = useJournalStatus();
  const { t } = useLanguage();
  const target = useDailyTarget();
  const day = useDay(date);
  const hydrationTarget = useStore((s) => s.hydrationTarget);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const totals = useMemo(() => {
    let kcal = 0;
    let eatenKcal = 0;
    let eatenProtein = 0;
    let eatenFat = 0;
    let eatenCarbs = 0;
    let eatenCount = 0;
    for (const cat of slots) {
      const recipe = resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows);
      if (recipe) {
        kcal += recipe.macros.kcal;
        if (day.eaten[cat]) {
          eatenKcal += recipe.macros.kcal;
          eatenProtein += recipe.macros.protein;
          eatenFat += recipe.macros.fat;
          eatenCarbs += recipe.macros.carbs;
          eatenCount++;
        }
      }
    }
    return {
      kcal,
      eatenKcal,
      eatenProtein,
      eatenFat,
      eatenCarbs,
      eatenCount,
    };
  }, [day, slots, rows]);
  return (
    <div className="space-y-5">
      {/* Summary grid */}
      <div className="grid grid-cols-2 gap-3 [&>div:last-child]:col-span-2 min-[400px]:grid-cols-3 min-[400px]:[&>div:last-child]:col-span-1">
        <StatCard
          icon={<Flame className="h-4 w-4" />}
          label={t("Kalorie")}
          value={`${totals.eatenKcal}`}
          suffix={` / ${target.kcal} kcal`}
          progress={(totals.eatenKcal / target.kcal) * 100}
        />

        <StatCard
          icon={<Droplet className="h-4 w-4" />}
          label={t("Nawodnienie")}
          value={`${day.hydration}`}
          suffix={` / ${hydrationTarget} ml`}
          progress={(day.hydration / hydrationTarget) * 100}
        />

        <StatCard
          icon={<span className="text-xs font-bold">✓</span>}
          label={t("Posiłki")}
          value={`${totals.eatenCount}/${slots.length}`}
          suffix={t(" zjedzone")}
          progress={(totals.eatenCount / slots.length) * 100}
        />
      </div>

      {/* Macros on eaten meals */}
      <div className="border-b border-border py-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">{t("Makrosk\u0142adniki")}</h2>
          <span className="text-xs text-muted-foreground">
            {t("ze zjedzonych posi\u0142k\xF3w")}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MacroBar
            label={t("Białko")}
            value={totals.eatenProtein}
            target={target.protein}
            color="bg-success"
          />
          <MacroBar
            label={t("Tłuszcz")}
            value={totals.eatenFat}
            target={target.fat}
            color="bg-warning"
          />
          <MacroBar
            label={t("Węgle")}
            value={totals.eatenCarbs}
            target={target.carbs}
            color="bg-macro-carbs"
          />
        </div>
      </div>

      {/* Water & shopping list */}
      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
        <ShoppingListButton date={date} />
        <Button asChild variant="outline">
          <Link to="/historia">{t("Historia dni")}</Link>
        </Button>
      </div>
      <DrinkTracker date={date} />

      {/* Meals */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-normal text-muted-foreground">
          {t("Plan dnia")}
        </h2>
        {slots.map((cat) => {
          const recipe = resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows);
          if (!recipe) return null;
          return (
            <RecipeCard
              key={cat}
              recipe={recipe}
              category={cat}
              date={date}
              eaten={day.eaten[cat]}
              importedRows={rows}
            />
          );
        })}
      </div>

      {/* Wellness: stress */}
      <div className="border-b border-border py-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Activity className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-semibold">{t("Samopoczucie")}</h2>
        </div>
        <StressTracker date={date} value={day.stress} />
      </div>

      {/* Notes */}
      <div className="border-b border-border py-5">
        <h2 className="mb-2 text-sm font-semibold">{t("Wnioski z dnia")}</h2>
        <p className="mb-2 text-xs text-muted-foreground">
          {t("Nastr\xF3j, trawienie, samopoczucie\u2026")}
        </p>
        <Textarea
          aria-label={t("Wnioski z dnia")}
          value={day.notes}
          onChange={(e) => actions.setNotes(date, e.target.value)}
          placeholder={t("Jak się dziś czułeś/aś?")}
          className="min-h-[100px]"
        />
        <p role="status" className="mt-2 text-xs text-muted-foreground">
          {t(
            userId
              ? journalStatus
              : "Notatki gościa są tylko na tym urządzeniu. Zaloguj się, aby zapisać je na koncie.",
          )}
        </p>
      </div>
    </div>
  );
}
function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const { t } = useLanguage();
  const pct = Math.min((value / target) * 100, 100);
  return (
    <div>
      <div className="mb-1 flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t(label)}</span>
        <span className="text-xs font-semibold">
          {Math.round(value)}
          <span className="text-muted-foreground">/{target}g</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full ${color} transition-all`}
          style={{
            width: `${pct}%`,
          }}
        />
      </div>
    </div>
  );
}
function StatCard({
  icon,
  label,
  value,
  suffix,
  progress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  suffix: string;
  progress: number;
}) {
  const { t } = useLanguage();
  return (
    <div className="border-b border-border py-3">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </span>
        {t(label)}
      </div>
      <div className="mt-2 text-2xl font-semibold text-foreground" aria-live="polite">
        {value}
        <span className="text-xs font-normal text-muted-foreground">{suffix}</span>
      </div>
      <Progress aria-label={t(label)} value={Math.min(progress, 100)} className="mt-2 h-1.5" />
    </div>
  );
}
function QuickCounter({
  icon,
  label,
  onClick,
  onMinus,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  onMinus: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center rounded-md border border-border bg-card">
      <Button
        size="icon"
        variant="ghost"
        aria-label={t("Odejmij 250 ml wody")}
        title={t("Odejmij 250 ml wody")}
        onClick={onMinus}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        onClick={onClick}
        aria-label={t("Dodaj 250 ml wody")}
        className="gap-1.5 px-1 text-sm font-medium"
      >
        {icon}
        {t(label)}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label={t("Dodaj kolejne 250 ml wody")}
        title={t("Dodaj 250 ml wody")}
        onClick={onClick}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
}
function StressTracker({ date, value }: { date: string; value: number }) {
  const { t } = useLanguage();
  const labels = [t("Spokój"), t("Lekki"), t("Średni"), t("Mocny"), t("Bardzo silny")];
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-medium text-muted-foreground">{t("Poziom stresu")}</span>
        <span className="text-xs text-muted-foreground">{value > 0 ? labels[value - 1] : "—"}</span>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value >= n;
          const color = n <= 2 ? "bg-success" : n === 3 ? "bg-warning" : "bg-danger";
          return (
            <Button
              variant="ghost"
              key={n}
              onClick={() => actions.setStress(date, value === n ? 0 : n)}
              aria-label={`Stres ${n}/5 — ${labels[n - 1]}`}
              aria-pressed={value === n}
              className={`min-h-11 flex-1 rounded-lg border transition-all ${active ? `${color} border-transparent` : "border-border bg-muted/40 hover:bg-accent"}`}
            >
              <span
                className={`text-sm font-semibold ${active ? "text-primary-foreground" : "text-muted-foreground"}`}
              >
                {n}
              </span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
function ShoppingListButton({ date }: { date: string }) {
  const { t } = useLanguage();
  const day = useDay(date);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const items = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const cat of slots) {
      const recipe = resolveMealEntry(day.selection[cat] ?? DEFAULT_SELECTION[cat], rows);
      if (!recipe) continue;
      for (const ing of recipe.ingredients) {
        const cur = map.get(ing.name) ?? [];
        cur.push(`${ing.amount} (${t(MEAL_LABELS[cat])})`);
        map.set(ing.name, cur);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [day, slots, rows, t]);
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
  const sorted = [...items].sort(
    (a, b) => Number(checked.includes(a[0])) - Number(checked.includes(b[0])),
  );
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <ShoppingBasket className="h-4 w-4" /> {t("Lista zakup\xF3w")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Lista zakup\xF3w")}</DialogTitle>
        </DialogHeader>
        <ul className="mt-2 space-y-2">
          {sorted.map(([name, amounts]) => {
            const done = checked.includes(name);
            return (
              <li key={name}>
                <label
                  className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border p-3 ${done ? "bg-muted/60 opacity-60" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggle(name)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className={`block text-sm font-medium ${done ? "line-through" : ""}`}>{name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{amounts.join(" · ")}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
