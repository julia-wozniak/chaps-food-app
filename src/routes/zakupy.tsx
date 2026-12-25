import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { Chip } from "@/components/Chip";
import { ShoppingList } from "@/components/ShoppingList";
import { DayPicker, WeekNav } from "@/components/WeekNav";
import { shiftDate, todayISO, useHydrated } from "@/lib/app-store";
import { useLanguage } from "@/lib/language";
import { mondayOf, weekOf } from "@/lib/week-days";

export const Route = createFileRoute("/zakupy")({
  validateSearch: z.object({
    /** A day of the shown week. Alone it means shopping for this one day. */
    date: z.string().date().optional().catch(undefined),
    /** Chosen days of that week, 0 is Monday: "0246". */
    dni: z.string().regex(/^[0-6]{1,7}$/).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "CHAPS – Zakupy" },
      { name: "description", content: "Jedna lista zakupów z posiłków wybranych dni." },
    ],
  }),
  component: ShoppingPage,
});

const EVERY_DAY = "0123456";

function ShoppingPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const today = todayISO();
  const days = weekOf(search.date ?? today);
  const rest = days.filter((day) => day >= today);
  const chosen = search.dni
    ? days.filter((_, i) => search.dni!.includes(String(i)))
    : search.date
      ? [search.date]
      : rest;
  const choose = (date: string, dni: string) =>
    navigate({ search: { date, dni }, replace: true, resetScroll: false });
  const toggle = (day: string) => {
    const next = days.map((d, i) => (chosen.includes(d) !== (d === day) ? i : "")).join("");
    if (next) choose(days[0], next);
  };
  const move = (weeks: 1 | -1) => {
    const monday = shiftDate(days[0], 7 * weeks);
    if (monday === mondayOf(today)) navigate({ search: {}, replace: true, resetScroll: false });
    else choose(monday, EVERY_DAY);
  };
  return (
    <AppShell title={t("Zakupy")} wide right={<WeekNav days={days} onMove={move} />}>
      {hydrated && (
        <>
          <DayPicker
            days={days}
            selected={chosen}
            onPick={toggle}
            label={t("Na które dni kupujesz?")}
            className="max-w-xl"
          />
          <div className="mb-6 mt-3 flex flex-wrap gap-2">
            {rest.length > 0 && rest.length < 7 && (
              <Chip
                on={chosen.join() === rest.join()}
                onClick={() => navigate({ search: {}, replace: true, resetScroll: false })}
              >
                {t(rest.length === 1 ? "Dziś" : "Od dziś do niedzieli")}
              </Chip>
            )}
            <Chip on={chosen.length === 7} onClick={() => choose(days[0], EVERY_DAY)}>
              {t("Cały tydzień")}
            </Chip>
          </div>
          <ShoppingList key={days[0]} dates={chosen} />
        </>
      )}
    </AppShell>
  );
}
