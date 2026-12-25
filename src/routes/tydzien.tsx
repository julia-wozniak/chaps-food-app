import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Lock, LockOpen, Repeat, ShoppingBag } from "lucide-react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Chip } from "@/components/Chip";
import { DishPhoto } from "@/components/DishPhoto";
import { DishLine, DishRow } from "@/components/DishRow";
import { PackStrips } from "@/components/PackStrips";
import { PlanMealDialog, type PlanCell } from "@/components/PlanMealDialog";
import { DayPicker, WeekNav } from "@/components/WeekNav";
import { Button } from "@/components/ui/button";
import { weight } from "@/lib/amounts";
import { actions, mealKey, shiftDate, todayISO, useHydrated, useStore } from "@/lib/app-store";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { useLanguage } from "@/lib/language";
import { showToast } from "@/lib/toast";
import { useWeek } from "@/lib/use-week";
import { fullDate, mondayOf, weekdayName, weekOf } from "@/lib/week-days";
import { planWeek, summarizeWeek, usualRest, type Variety, type WeekPlan } from "@/lib/week-plan";

export const Route = createFileRoute("/tydzien")({
  validateSearch: z.object({ date: z.string().date().optional().catch(undefined) }),
  head: () => ({
    meta: [
      { title: "CHAPS – Plan" },
      { name: "description", content: "Tydzień posiłków ułożony tak, żeby zużyć całe opakowania." },
      { property: "og:title", content: "CHAPS – Plan" },
      {
        property: "og:description",
        content: "Tydzień posiłków ułożony tak, żeby zużyć całe opakowania.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlanPage,
});

const STYLES: { value: Variety; label: string }[] = [
  { value: "less", label: "Mniej zakupów" },
  { value: "even", label: "Po równo" },
  { value: "more", label: "Różnorodnie" },
];

function PlanPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();
  const { date = todayISO() } = Route.useSearch();
  const days = weekOf(date);
  const show = (next: string) =>
    navigate({ search: { date: next === todayISO() ? undefined : next }, replace: true, resetScroll: false });
  const move = (weeks: 1 | -1) => {
    const monday = shiftDate(days[0], 7 * weeks);
    show(monday === mondayOf(todayISO()) ? todayISO() : monday);
  };
  return (
    <AppShell title={t("Plan")} wide right={<WeekNav days={days} onMove={move} />}>
      {hydrated ? (
        <Week key={days[0]} date={date} days={days} onDay={show} />
      ) : (
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      )}
    </AppShell>
  );
}

function Week({ date, days, onDay }: { date: string; days: string[]; onDay: (date: string) => void }) {
  const { t, locale } = useLanguage();
  const week = useWeek(days);
  const { recipes, entries, dishes, pools, packs, plan, slots, people, isPlanned, isEaten } = week;
  const variety = useStore((s) => s.variety);
  const locked = useStore((s) => s.locked);
  const storedDays = useStore((s) => s.days);
  const [editing, setEditing] = useState<PlanCell | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayISO();
  const summary = useMemo(() => summarizeWeek(plan, dishes, packs, people), [plan, dishes, packs, people]);
  const usual = useMemo(
    () => usualRest({ days, slots, pools, packs, people }),
    // The comparison is the same for every week of seven days.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slots, pools, packs, people],
  );

  const canChange = (d: string, slot: MealCategory) =>
    d >= today && !isEaten(d, slot) && !locked.includes(mealKey(d, slot));
  const pick = (from: (d: string, slot: MealCategory) => string | undefined, wanted: boolean): WeekPlan =>
    Object.fromEntries(
      days.map((d) => [
        d,
        Object.fromEntries(
          slots.flatMap((slot) => {
            const id = canChange(d, slot) === wanted ? from(d, slot) : undefined;
            return id ? [[slot, id]] : [];
          }),
        ),
      ]),
    );
  const upcoming = days.filter((d) => d >= today);
  const planned = days.some(isPlanned);
  const lockedCount = upcoming.reduce(
    (n, d) => n + slots.filter((slot) => locked.includes(mealKey(d, slot))).length,
    0,
  );
  const free = upcoming.some((d) => slots.some((slot) => canChange(d, slot)));

  const arrange = () => {
    setBusy(true);
    // Lets the button show that it's working: a slow phone may need a moment.
    setTimeout(() => {
      const next = planWeek({
        days,
        slots,
        pools,
        packs,
        people,
        variety,
        locked: pick((d, slot) => plan[d][slot], false),
        others: dishes,
        seed: Math.floor(Math.random() * 1e9),
      });
      const undo = actions.applyPlan(pick((d, slot) => next[d][slot], true));
      const { restGrams } = summarizeWeek(next, dishes, packs, people);
      showToast(`${t("Tydzień ułożony. Zostanie")} ${weight(restGrams, locale)}.`, undo);
      setBusy(false);
    }, 30);
  };

  // Last week's dishes, only from days that were planned and dishes that still exist.
  const previous = pick((d, slot) => {
    const before = shiftDate(d, -7);
    const id = isPlanned(before) ? storedDays[before]?.selection[slot] : undefined;
    return id && entries.has(id) ? id : undefined;
  }, true);
  const canCopy = Object.values(previous).some((day) => Object.keys(day).length > 0);

  if (recipes.isLoading)
    return (
      <p role="status" className="text-muted-foreground">
        {t("Wczytywanie przepisów")}
      </p>
    );
  if (recipes.isError)
    return (
      <div role="alert" className="space-y-3">
        <p>{t("Nie udało się wczytać Twoich przepisów.")}</p>
        <Button variant="outline" onClick={() => void recipes.refetch()}>
          {t("Spróbuj ponownie")}
        </Button>
      </div>
    );

  const toggleLock = (d: string, slot: MealCategory) => {
    const on = locked.includes(mealKey(d, slot));
    actions.setLocked(d, slot, !on);
  };
  const cellButtons = (d: string, slot: MealCategory) => {
    const on = locked.includes(mealKey(d, slot));
    const where = `${weekdayName(d, locale)}, ${t(MEAL_LABELS[slot]).toLowerCase()}`;
    return (
      <span className="flex shrink-0">
        {isEaten(d, slot) ? (
          <span className="grid size-11 place-items-center text-primary" title={t("Zjedzone")}>
            <Check className="size-5" aria-hidden />
            <span className="sr-only">{t("Zjedzone")}</span>
          </span>
        ) : (
          d >= today && (
            <Button
              variant="ghost"
              size="icon"
              aria-pressed={on}
              aria-label={`${t("Zablokuj danie")}: ${where}`}
              title={t(on ? "Odblokuj danie" : "Zablokuj danie")}
              onClick={() => toggleLock(d, slot)}
              className={on ? "bg-secondary text-secondary-foreground" : "text-muted-foreground"}
            >
              {on ? <Lock aria-hidden /> : <LockOpen aria-hidden />}
            </Button>
          )
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${t("Zamień lub przenieś")}: ${where}`}
          title={t("Zamień lub przenieś")}
          onClick={() => setEditing({ date: d, slot })}
        >
          <Repeat aria-hidden />
        </Button>
      </span>
    );
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      {upcoming.length > 0 && (
        <section className="-mx-5 bg-primary px-5 py-6 text-primary-foreground sm:-mx-6 sm:px-6 lg:mx-0 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:rounded-2xl lg:px-8">
          <div>
            {planned ? (
              <>
                <h2 className="sr-only">{t("Resztki w tym tygodniu")}</h2>
                <p className="font-display text-[2.75rem] font-bold leading-none">
                  {weight(summary.restGrams, locale)}
                </p>
                <p className="mt-2">{t("tyle świeżych produktów zostanie po tym tygodniu")}</p>
                {usual > summary.restGrams && (
                  <p className="mt-1 text-sm">
                    {t("Przy losowym wyborze dań zwykle zostaje ok.")}{" "}
                    {weight(Math.round(usual / 10) * 10, locale)}.
                  </p>
                )}
                {summary.unknown.length > 0 && (
                  <p className="mt-1 text-sm">
                    {t("Bez produktów, których opakowania nie znamy:")} {summary.unknown.length}.
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="text-2xl">{t("Tydzień bez resztek")}</h2>
                <p className="mt-2 max-w-prose">
                  {t(
                    "Ten tydzień nie ma jeszcze planu, więc widać w nim dania przykładowe. Dobierzemy dania tak, żeby zużyć całe opakowania.",
                  )}
                </p>
              </>
            )}
          </div>
          <Button
            onClick={arrange}
            disabled={busy || !free}
            className="mt-5 w-full bg-background text-foreground hover:bg-background/90 lg:mt-0 lg:w-auto lg:shrink-0"
          >
            {t(busy ? "Układam" : planned ? "Ułóż inaczej" : "Ułóż tydzień")}
          </Button>
        </section>
      )}

      {upcoming.length > 0 && (
        <section>
          <h2 className="sr-only">{t("Czego wolisz?")}</h2>
          <div role="group" aria-label={t("Czego wolisz?")} className="flex flex-wrap gap-2">
            {STYLES.map(({ value, label }) => (
              <Chip key={value} on={variety === value} onClick={() => actions.setVariety(value)}>
                {t(label)}
              </Chip>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Teraz: różne dania")} {summary.dishes}, {t("produkty")} {summary.products}.{" "}
            {lockedCount > 0 && `${t("Zablokowane dania:")} ${lockedCount}. `}
            {t("Zmiana zadziała przy następnym układaniu.")}
          </p>
        </section>
      )}

      <section>
        <div className="lg:hidden">
          <DayPicker days={days} selected={[date]} onPick={onDay} label={t("Dzień tygodnia")} />
          <h2 className="mt-5 text-xl first-letter:uppercase">{fullDate(date, locale)}</h2>
          <ul className="mt-1">
            {slots.map((slot) => {
              const entry = entries.get(plan[date]?.[slot] ?? "");
              return (
                <li key={slot} className="border-b border-border">
                  {entry ? (
                    <DishRow
                      entry={entry}
                      search={{ date, posilek: slot }}
                      note={<DishLine entry={entry} meal={slot} />}
                      done={isEaten(date, slot)}
                      action={cellButtons(date, slot)}
                    />
                  ) : (
                    <div className="flex items-center justify-between gap-2 py-4">
                      <span>
                        <span className="block text-sm text-muted-foreground">{t(MEAL_LABELS[slot])}</span>
                        {t("Tego przepisu już nie ma.")}
                      </span>
                      {cellButtons(date, slot)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="hidden grid-cols-7 gap-x-3 gap-y-5 lg:grid">
          {days.map((d) => (
            <h2
              key={d}
              className={`border-b-2 pb-2 text-base first-letter:uppercase ${d === today ? "border-primary text-primary" : "border-border"}`}
            >
              {weekdayName(d, locale)}
              <span className="block font-sans text-sm font-normal text-muted-foreground">
                {Number(d.slice(8))}
                {d === today && `, ${t("dziś")}`}
              </span>
            </h2>
          ))}
          {slots.map((slot) =>
            days.map((d) => {
              const entry = entries.get(plan[d]?.[slot] ?? "");
              return (
                <div key={`${d}${slot}`} className="flex min-w-0 flex-col">
                  {entry ? (
                    <Link
                      to="/przepis/$id"
                      params={{ id: entry.recipe.id }}
                      search={{ date: d, posilek: slot }}
                      className="rounded-lg"
                    >
                      <DishPhoto entry={entry} className="h-24 rounded-lg" />
                      <span className="mt-2 block text-xs text-muted-foreground">{t(MEAL_LABELS[slot])}</span>
                      <span className="block text-sm font-semibold leading-snug">{entry.recipe.name}</span>
                    </Link>
                  ) : (
                    <p className="text-sm">
                      <span className="block text-xs text-muted-foreground">{t(MEAL_LABELS[slot])}</span>
                      {t("Tego przepisu już nie ma.")}
                    </p>
                  )}
                  <span className="-ml-3 mt-auto">{cellButtons(d, slot)}</span>
                </div>
              );
            }),
          )}
        </div>
        <div className="mt-6 grid gap-3 lg:flex">
          <Button asChild>
            <Link to="/zakupy" search={{ date: days[0], dni: "0123456".slice(upcoming.length ? -upcoming.length : 0) }}>
              <ShoppingBag aria-hidden />
              {t("Zrób z tego zakupy")}
            </Link>
          </Button>
          {canCopy && (
            <Button
              variant="outline"
              className="h-auto whitespace-normal"
              onClick={() => showToast(t("Skopiowano poprzedni tydzień."), actions.applyPlan(previous))}
            >
              {t("Skopiuj poprzedni tydzień")}
            </Button>
          )}
        </div>
      </section>

      {planned && <PackStrips summary={summary} />}
      <PlanMealDialog cell={editing} week={week} onClose={() => setEditing(null)} />
    </div>
  );
}
