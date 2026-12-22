import { Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { DRINK_LABELS, journalSchema, summarizeDay } from "@/lib/daily-journal";
import { resolveMealEntry } from "@/lib/meal-entry";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { shiftDate, todayISO } from "@/lib/app-store";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/historia")({
  head: () => ({
    meta: [
      { title: "CHAPS — Historia dni" },
      {
        name: "description",
        content: "Twoje zjedzone posiłki, napoje, dzienne cele i notatki dzień po dniu.",
      },
      { property: "og:title", content: "CHAPS — Historia dni" },
      {
        property: "og:description",
        content: "Prywatny dziennik posiłków, nawodnienia i samopoczucia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});
function HistoryPage() {
  const { userId, ready } = useAuthState();
  const { t } = useLanguage();
  return (
    <AppShell title={t("Historia dni")}>
      {!ready ? (
        <p>{t("Wczytywanie konta")}</p>
      ) : !userId ? (
        <Button asChild>
          <Link to="/auth">{t("Zaloguj się, aby zobaczyć historię.")}</Link>
        </Button>
      ) : (
        <Suspense fallback={<p>{t("Wczytywanie dziennika…")}</p>}>
          <History userId={userId} />
        </Suspense>
      )}
    </AppShell>
  );
}
function History({ userId }: { userId: string }) {
  const { t, locale } = useLanguage();
  const { rows } = useApprovedRecipes();
  const [end, setEnd] = useState(todayISO());
  const start = shiftDate(end, -13);
  const { data } = useSuspenseQuery({
    queryKey: ["daily-history", userId, start, end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_journals")
        .select("day,state,targets")
        .eq("owner_id", userId)
        .gte("day", start)
        .lte("day", end)
        .order("day", { ascending: false });
      if (error) return { rows: [], error: true };
      return { rows: data, error: false };
    },
  });
  const days = Array.from({ length: 14 }, (_, i) => shiftDate(end, -i));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label={t("Poprzedni zakres dni")}
          onClick={() => setEnd(shiftDate(end, -14))}
        >
          <ChevronLeft />
        </Button>
        <span className="text-center text-sm">
          {start} – {end}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("Następny zakres dni")}
          disabled={end >= todayISO()}
          onClick={() => setEnd(shiftDate(end, 14))}
        >
          <ChevronRight />
        </Button>
      </div>
      {data.error ? (
        <p role="alert">{t("Nie udało się wczytać dziennika.")}</p>
      ) : (
        days.map((date) => {
          const row = data.rows.find((r) => r.day === date);
          const parsed = row
            ? journalSchema.safeParse({ state: row.state, targets: row.targets })
            : null;
          const journal = parsed?.success ? parsed.data : null;
          const totals = journal
            ? summarizeDay(journal, (id) => resolveMealEntry(id, rows)?.macros.kcal ?? null)
            : null;
          return (
            <section key={date} className="space-y-3 border-b border-border py-4">
              <h2 className="font-editorial text-2xl">
                {new Intl.DateTimeFormat(locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                }).format(new Date(date))}
              </h2>
              {journal && totals ? (
                <>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="block text-muted-foreground">{t("Posiłki")}</span>
                      <strong>
                        {totals.count}/{totals.meals}
                      </strong>
                      {totals.count === totals.meals && " ✓"}
                    </div>
                    <div>
                      <span className="block text-muted-foreground">{t("Kalorie")}</span>
                      <strong>
                        {totals.kcal}/{totals.kcalTarget} kcal
                      </strong>
                    </div>
                    <div>
                      <span className="block text-muted-foreground">{t("Napoje")}</span>
                      <strong>
                        {totals.hydration}/{totals.hydrationTarget} ml
                      </strong>
                      {totals.hydration >= totals.hydrationTarget && " ✓"}
                    </div>
                  </div>
                  {journal.state.drinks?.map((drink) => (
                    <span
                      key={drink.id}
                      className="mr-3 inline-block text-xs text-muted-foreground"
                    >
                      {t(DRINK_LABELS[drink.type])} · {drink.ml} ml
                    </span>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    {t("Poziom stresu")}: {journal.state.stress || "—"}/5
                  </p>
                  {journal.state.notes && (
                    <p className="whitespace-pre-wrap break-words text-sm">{journal.state.notes}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t("Brak zapisu dla tego dnia.")}</p>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
