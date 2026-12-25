import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Activity, CalendarDays, Check, Droplet, Flame, Repeat, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Chapsik } from "@/components/Brand";
import { useJournalStatus } from "@/components/DailyJournalSync";
import { DateStrip } from "@/components/DateStrip";
import { DishLine, DishRow } from "@/components/DishRow";
import { DishPhoto } from "@/components/DishPhoto";
import { DrinkTracker } from "@/components/DrinkTracker";
import { FirstSteps } from "@/components/FirstSteps";
import { HardDay } from "@/components/HardDay";
import { MissingMeal } from "@/components/MissingMeal";
import { SwapMeal } from "@/components/SwapMeal";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  actions,
  shiftDate,
  todayISO,
  useDailyTarget,
  useDay,
  useHydrated,
  useMealSlots,
  useStore,
} from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { findEntry, nextMeal, type CookbookEntry } from "@/lib/cookbook";
import { DEFAULT_SELECTION, MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { showToast } from "@/lib/toast";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "CHAPS – Dziś – Twój jadłospis Low FODMAP",
      },
      {
        name: "description",
        content: "Twój dzienny plan posiłków, cele kalorii, nawodnienie i samopoczucie w CHAPS.",
      },
      {
        property: "og:title",
        content: "CHAPS – Dziś – Twój jadłospis Low FODMAP",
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
  const { t, locale } = useLanguage();
  const hydrated = useHydrated();
  const { ready } = useAuthState();
  const { rows, isLoading } = useApprovedRecipes();
  const [date, setDate] = useState(todayISO());
  const [picking, setPicking] = useState(false);
  const isNew = useStore(
    (s) => !s.introDone && !Object.keys(s.days).length && !s.favorites.length,
  );
  const isToday = date === todayISO();

  // Only a new user waits here, to be sure there is no saved plan.
  if (hydrated && isNew && (!ready || isLoading))
    return (
      <AppShell>
        <p role="status" className="py-10 text-center text-muted-foreground">
          {t("Wczytywanie przepisów")}
        </p>
      </AppShell>
    );
  if (hydrated && isNew && !rows.length)
    return (
      <AppShell>
        <FirstSteps />
      </AppShell>
    );

  return (
    <AppShell
      wide
      title={
        isToday
          ? t("Co dziś na chaps?")
          : new Intl.DateTimeFormat(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            })
              .format(new Date(date))
              .replace(/^./, (letter) => letter.toUpperCase())
      }
      right={
        <>
          {!isToday && (
            <Button size="sm" variant="ghost" onClick={() => setDate(todayISO())}>
              {t("Wróć do dziś")}
            </Button>
          )}
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("Wybierz inny dzień")}
            title={t("Wybierz inny dzień")}
            aria-expanded={picking}
            onClick={() => setPicking((open) => !open)}
          >
            <CalendarDays aria-hidden />
          </Button>
        </>
      }
    >
      {picking && <DateStrip date={date} setDate={setDate} />}
      {hydrated && <DayContent key={date} date={date} isToday={isToday} />}
    </AppShell>
  );
}

type PlannedMeal = { slot: MealCategory; id: string; entry: CookbookEntry | null; eaten: boolean };

function DayContent({ date, isToday }: { date: string; isToday: boolean }) {
  const { t } = useLanguage();
  const day = useDay(date);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const heading = useRef<HTMLHeadingElement>(null);
  const meals: PlannedMeal[] = slots.map((slot) => {
    const id = day.selection[slot] ?? DEFAULT_SELECTION[slot];
    return { slot, id, entry: findEntry(id, rows), eaten: Boolean(day.eaten[slot]) };
  });
  const nextSlot = nextMeal(slots, day.eaten, isToday ? new Date().getHours() : null);
  const next = meals.find((meal) => meal.slot === nextSlot);
  const rest = meals.filter((meal) => meal !== next);

  const markEaten = ({ slot, eaten }: PlannedMeal) => {
    actions.setEaten(date, slot, !eaten);
    if (!eaten)
      showToast(`${t("Zjedzone")}: ${t(MEAL_LABELS[slot])}`, () => actions.setEaten(date, slot, false));
  };

  return (
    <div className="gap-10 lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
      <div className="space-y-8">
        {!next ? (
          <DayDone date={date} isToday={isToday} />
        ) : next.entry ? (
          <NextMeal
            key={next.slot}
            date={date}
            meal={next}
            entry={next.entry}
            onEaten={() => {
              markEaten(next);
              heading.current?.focus({ preventScroll: true });
            }}
          />
        ) : (
          <MissingMeal category={next.slot} />
        )}

        {rest.length > 0 && (
          <section>
            <h2 ref={heading} tabIndex={-1} className="text-xl outline-none">
              {t(next ? "Reszta dnia" : "Zjedzone")}
            </h2>
            <ul className="mt-2">
              {rest.map((meal) => (
                <li key={meal.slot} className="border-b border-border">
                  {meal.entry ? (
                    <DishRow
                      entry={meal.entry}
                      search={{ date, posilek: meal.slot }}
                      note={<DishLine entry={meal.entry} meal={meal.slot} />}
                      done={meal.eaten}
                      action={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-pressed={meal.eaten}
                          aria-label={`${t("Zjedzone")}: ${t(MEAL_LABELS[meal.slot])}`}
                          title={t("Zjedzone")}
                          onClick={() => markEaten(meal)}
                          className={`rounded-full border-2 ${meal.eaten ? "border-primary bg-primary text-primary-foreground" : "border-input text-input"}`}
                        >
                          <Check aria-hidden className="!size-5" />
                        </Button>
                      }
                    />
                  ) : (
                    <div className="py-3">
                      <MissingMeal category={meal.slot} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isToday && next && <HardDay date={date} meal={next.slot} currentId={next.id} />}
      </div>
      <DayDetails date={date} meals={meals} />
    </div>
  );
}

function NextMeal({
  date,
  meal,
  entry,
  onEaten,
}: {
  date: string;
  meal: PlannedMeal;
  entry: CookbookEntry;
  onEaten: () => void;
}) {
  const { t } = useLanguage();
  const link = {
    to: "/przepis/$id",
    params: { id: entry.recipe.id },
    search: { date, posilek: meal.slot },
  } as const;
  return (
    <section
      aria-labelledby="next-meal"
      className="-mx-5 overflow-hidden bg-primary text-background [--ring:var(--highlight)] sm:mx-0 sm:rounded-2xl"
    >
      <Link {...link} tabIndex={-1} aria-hidden="true" className="block">
        <DishPhoto entry={entry} credit eager className="aspect-[4/3] text-foreground lg:aspect-[16/10]" />
      </Link>
      <div className="p-5 sm:p-6">
        <DishLine entry={entry} meal={meal.slot} />
        <h2 id="next-meal" className="mt-1 text-[1.65rem]">
          {entry.recipe.name}
        </h2>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Button asChild className="flex-1 bg-background text-foreground hover:bg-highlight-soft">
            <Link {...link}>{t("Zobacz przepis")}</Link>
          </Button>
          <Button
            variant="ghost"
            onClick={onEaten}
            className="flex-1 border-[1.5px] border-background not-aria-pressed:hover:bg-foreground/25"
          >
            <Check aria-hidden /> {t("Zjedzone")}
          </Button>
          <SwapMeal date={date} category={meal.slot} currentId={meal.id}>
            <Button variant="ghost" className="w-full not-aria-pressed:hover:bg-foreground/25">
              <Repeat aria-hidden /> {t("Zamień na inne danie")}
            </Button>
          </SwapMeal>
        </div>
      </div>
    </section>
  );
}

function DayDone({ date, isToday }: { date: string; isToday: boolean }) {
  const { t } = useLanguage();
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  const tomorrow = useDay(shiftDate(date, 1));
  const first = findEntry(tomorrow.selection[slots[0]] ?? DEFAULT_SELECTION[slots[0]], rows);
  return (
    <section className="rounded-2xl bg-highlight-soft px-6 pt-7 text-center">
      <h2 className="text-2xl">
        {t(isToday ? "Na dziś wszystko" : "Wszystkie posiłki zjedzone")}
      </h2>
      {isToday && first && (
        <p className="mt-1">
          {t("Jutro na początek:")} {first.recipe.name}.
        </p>
      )}
      <Chapsik className="mx-auto mt-3 w-48" />
    </section>
  );
}

/** Numbers and notes of the day. They follow the meals on a phone and sit beside them on a computer. */
function DayDetails({ date, meals }: { date: string; meals: PlannedMeal[] }) {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const { status: journalStatus } = useJournalStatus();
  const target = useDailyTarget();
  const day = useDay(date);
  const hydrationTarget = useStore((s) => s.hydrationTarget);
  const totals = useMemo(() => {
    const sum = { kcal: 0, protein: 0, fat: 0, carbs: 0, count: 0 };
    for (const { entry, eaten } of meals) {
      if (!entry || !eaten) continue;
      sum.kcal += entry.recipe.macros.kcal;
      sum.protein += entry.recipe.macros.protein;
      sum.fat += entry.recipe.macros.fat;
      sum.carbs += entry.recipe.macros.carbs;
      sum.count++;
    }
    return sum;
  }, [meals]);
  return (
    <div className="mt-10 space-y-5 lg:mt-0">
      <h2 className="text-xl">{t("Twój dzień w liczbach")}</h2>
      <div className="grid grid-cols-2 gap-3 [&>div:last-child]:col-span-2 min-[400px]:grid-cols-3 min-[400px]:[&>div:last-child]:col-span-1">
        <StatCard
          icon={<Flame className="h-4 w-4" />}
          label={t("Kalorie")}
          value={`${totals.kcal}`}
          suffix={` / ${target.kcal} kcal`}
          progress={(totals.kcal / target.kcal) * 100}
        />
        <StatCard
          icon={<Droplet className="h-4 w-4" />}
          label={t("Nawodnienie")}
          value={`${day.hydration}`}
          suffix={` / ${hydrationTarget} ml`}
          progress={(day.hydration / hydrationTarget) * 100}
        />
        <StatCard
          icon={<Check className="h-4 w-4" />}
          label={t("Posiłki")}
          value={`${totals.count}/${meals.length}`}
          suffix={t(" zjedzone")}
          progress={(totals.count / meals.length) * 100}
        />
      </div>

      <div className="border-b border-border pb-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg">{t("Makroskładniki")}</h2>
          <span className="text-xs text-muted-foreground">{t("ze zjedzonych posiłków")}</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <MacroBar
            label={t("Białko")}
            value={totals.protein}
            target={target.protein}
            color="bg-macro-protein"
          />
          <MacroBar
            label={t("Tłuszcz")}
            value={totals.fat}
            target={target.fat}
            color="bg-macro-fat"
          />
          <MacroBar
            label={t("Węgle")}
            value={totals.carbs}
            target={target.carbs}
            color="bg-macro-carbs"
          />
        </div>
      </div>
      <DrinkTracker date={date} />

      <div className="border-b border-border pb-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Activity className="h-4 w-4" />
          </span>
          <h2 className="text-lg">{t("Samopoczucie")}</h2>
        </div>
        <StressTracker date={date} value={day.stress} />
      </div>

      <div className="border-b border-border pb-5">
        <h2 className="mb-2 text-lg">{t("Wnioski z dnia")}</h2>
        <p className="mb-2 text-xs text-muted-foreground">
          {t("Nastrój, trawienie, samopoczucie…")}
        </p>
        <Textarea
          aria-label={t("Wnioski z dnia")}
          value={day.notes}
          onChange={(e) => actions.setNotes(date, e.target.value)}
          placeholder={t("Jak się dziś czujesz?")}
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

      <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
        <Button asChild variant="outline">
          <Link to="/zakupy" search={{ date }}>
            <ShoppingBag className="h-4 w-4" /> {t("Lista zakupów")}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/historia">{t("Historia dni")}</Link>
        </Button>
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
function StressTracker({ date, value }: { date: string; value: number }) {
  const { t } = useLanguage();
  const labels = [t("Spokój"), t("Lekki"), t("Średni"), t("Mocny"), t("Bardzo silny")];
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-medium text-muted-foreground">{t("Poziom stresu")}</span>
        <span className="text-xs text-muted-foreground">{value > 0 ? labels[value - 1] : "–"}</span>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value >= n;
          const color = 
            n <= 2
              ? "bg-success hover:bg-success"
              : n === 3
                ? "bg-warning hover:bg-warning"
                : "bg-danger hover:bg-danger";
          return (
            <Button
              variant="ghost"
              key={n}
              onClick={() => actions.setStress(date, value === n ? 0 : n)}
              aria-label={`Stres ${n}/5 – ${labels[n - 1]}`}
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
