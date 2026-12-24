import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Chapsik } from "@/components/Brand";
import { RecipeSections } from "@/components/RecipeSections";
import { AppShell } from "@/components/AppShell";
import { RecipeCard } from "@/components/RecipeCard";
import { MEAL_LABELS, MEAL_ORDER, RECIPES, type MealCategory } from "@/lib/diet-data";
import { todayISO, useHydrated, useStore } from "@/lib/app-store";
import { Star } from "lucide-react";

export const Route = createFileRoute("/odkrywaj")({
  head: () => ({
    meta: [
      { title: "CHAPS – Katalog przepisów" },
      { name: "description", content: "Przeglądaj katalog przepisów i zapisuj ulubione." },
      { property: "og:title", content: "CHAPS – Katalog przepisów" },
      { property: "og:description", content: "Przeglądaj katalog przepisów i zapisuj ulubione." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});

function DiscoverPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const [tab, setTab] = useState<MealCategory | "fav">("sniadanie");
  return (
    <AppShell title={t("Katalog przepisów")}>
      <RecipeSections />
      <div className="mb-4 flex flex-wrap gap-1 border-b border-border pb-4">
        {MEAL_ORDER.map((c) => (
          <Button
            variant="ghost"
            key={c}
            aria-pressed={tab === c}
            onClick={() => setTab(c)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === c
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent"
            }`}
          >
            {t(MEAL_LABELS[c])}
          </Button>
        ))}
        <Button
          variant="ghost"
          aria-pressed={tab === "fav"}
          onClick={() => setTab("fav")}
          className={`flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
            tab === "fav"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent"
          }`}
        >
          <Star className="h-3 w-3" /> {t("Ulubione")}
        </Button>
      </div>
      {hydrated && <Content tab={tab} />}
    </AppShell>
  );
}

function Content({ tab }: { tab: MealCategory | "fav" }) {
  const { t } = useLanguage();
  const date = todayISO();
  const favorites = useStore((s) => s.favorites);

  if (tab === "fav") {
    const all = MEAL_ORDER.flatMap((c) => RECIPES[c].map((r) => ({ r, c })));
    const favs = all.filter(({ r }) => favorites.includes(r.id));
    if (favs.length === 0)
      return (
        <div className="rounded-2xl bg-highlight-soft px-6 pt-6 text-center">
          <h2 className="text-xl">{t("Nie masz jeszcze ulubionych przepisów.")}</h2>
          <p className="mt-1 text-sm">{t("Dotknij gwiazdki na przepisie, aby go tu zapisać.")}</p>
          <Chapsik className="mx-auto mt-2 w-44" />
        </div>
      );
    return (
      <div className="space-y-3">
        {favs.map(({ r, c }) => (
          <RecipeCard key={r.id} recipe={r} category={c} date={date} showSwap={false} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {RECIPES[tab].map((r) => (
        <RecipeCard key={r.id} recipe={r} category={tab} date={date} showSwap={false} />
      ))}
    </div>
  );
}
