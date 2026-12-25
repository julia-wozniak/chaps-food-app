import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { FileUp, Search, Star, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Chapsik } from "@/components/Brand";
import { DishPhoto } from "@/components/DishPhoto";
import { DishLine } from "@/components/DishRow";
import { RecipeSections } from "@/components/RecipeSections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHydrated, useStore } from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { cookbookEntries, filterCookbook, type CookbookEntry } from "@/lib/cookbook";
import { MEAL_LABELS, MEAL_ORDER } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { cookbookSearch } from "@/lib/recipe-search";

export const Route = createFileRoute("/posilki")({
  validateSearch: cookbookSearch,
  head: () => ({
    meta: [
      { title: "CHAPS – Przepisy" },
      {
        name: "description",
        content: "Twoja książka kucharska: przepisy z PDF i wbudowane, z szukaniem i ulubionymi.",
      },
      { property: "og:title", content: "CHAPS – Przepisy" },
      {
        property: "og:description",
        content: "Twoja książka kucharska: przepisy z PDF i wbudowane, z szukaniem i ulubionymi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CookbookPage,
});

function CookbookPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  return (
    <AppShell
      wide
      title={t("Przepisy")}
      right={
        <Button asChild size="sm" variant="outline">
          <Link to="/import">
            <FileUp className="h-4 w-4" /> {t("Import PDF")}
          </Link>
        </Button>
      }
    >
      <RecipeSections />
      {hydrated && <Cookbook />}
    </AppShell>
  );
}

function Cookbook() {
  const { t } = useLanguage();
  // Search and filters live in the address, so coming back from a recipe keeps them.
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { userId, ready } = useAuthState();
  const { rows, isLoading, isError, refetch } = useApprovedRecipes();
  const favorites = useStore((s) => s.favorites);
  const [q, setQ] = useState(search.q ?? "");
  const update = (patch: Partial<typeof search>) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    });

  useEffect(() => {
    if (q === (search.q ?? "")) return;
    const timer = setTimeout(
      () =>
        void navigate({
          search: (prev) => ({ ...prev, q: q || undefined }),
          replace: true,
          resetScroll: false,
        }),
      250,
    );
    return () => clearTimeout(timer);
  }, [q, search.q, navigate]);

  const entries = useMemo(() => cookbookEntries(rows), [rows]);
  const found = filterCookbook(entries, {
    q,
    meal: search.posilek,
    favorites: search.ulubione && favorites,
    quick: Boolean(search.szybkie),
    own: Boolean(search.moje),
  });
  const own = found.filter((e) => e.row);
  const builtIn = found.filter((e) => !e.row);
  const filtered = Boolean(q || search.posilek || search.ulubione || search.szybkie || search.moje);
  const clear = () => {
    setQ("");
    void navigate({ search: {}, replace: true, resetScroll: false });
  };

  return (
    <div>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label={t("Szukaj dania lub składnika")}
          placeholder={t("Szukaj dania lub składnika")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="px-11 [&::-webkit-search-cancel-button]:hidden"
        />
        {q && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Wyczyść szukanie")}
            onClick={() => setQ("")}
            className="absolute right-0.5 top-1/2 -translate-y-1/2"
          >
            <X aria-hidden />
          </Button>
        )}
      </div>
      <div
        role="group"
        aria-label={t("Filtry")}
        className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1.5 pt-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        <Chip
          on={Boolean(search.ulubione)}
          onClick={() => update({ ulubione: search.ulubione ? undefined : 1 })}
        >
          <Star aria-hidden /> {t("Ulubione")}
        </Chip>
        {MEAL_ORDER.map((meal) => (
          <Chip
            key={meal}
            on={search.posilek === meal}
            onClick={() => update({ posilek: search.posilek === meal ? undefined : meal })}
          >
            {t(MEAL_LABELS[meal])}
          </Chip>
        ))}
        <Chip
          on={Boolean(search.szybkie)}
          onClick={() => update({ szybkie: search.szybkie ? undefined : 1 })}
        >
          {t("Do 15 min")}
        </Chip>
        {rows.length > 0 && (
          <Chip
            on={Boolean(search.moje)}
            onClick={() => update({ moje: search.moje ? undefined : 1 })}
          >
            {t("Z mojego PDF")}
          </Chip>
        )}
      </div>
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        {t("Dania:")} {found.length}
        {search.szybkie && rows.length > 0 && (
          <>. {t("Przepisy z PDF nie podają czasu, więc ten filtr je pomija.")}</>
        )}
      </p>

      {ready && !userId && !filtered && (
        <p className="mt-4 rounded-lg bg-highlight-soft p-4">
          {t("Masz przepisy na koncie?")}{" "}
          <Link to="/auth" className="font-semibold underline underline-offset-4">
            {t("Zaloguj się, aby zobaczyć swoje przepisy")}
          </Link>
        </p>
      )}
      {isLoading && (
        <p role="status" className="mt-4 text-muted-foreground">
          {t("Wczytywanie przepisów")}…
        </p>
      )}
      {isError && (
        <div className="mt-4 space-y-2">
          <p role="alert" className="text-destructive">
            {t("Nie udało się wczytać Twoich przepisów.")}
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            {t("Spróbuj ponownie")}
          </Button>
        </div>
      )}

      {own.length > 0 && <Shelf title={t("Z Twojego PDF")} entries={own} />}
      {builtIn.length > 0 && (
        <Shelf title={rows.length > 0 ? t("Wbudowane w CHAPS") : undefined} entries={builtIn} />
      )}
      {found.length === 0 && !isLoading && !isError && (
        <div className="mt-6 rounded-2xl bg-highlight-soft px-6 pt-7 text-center">
          <h2 className="text-2xl">
            {t(
              search.ulubione && !favorites.length
                ? "Nie masz jeszcze ulubionych przepisów."
                : "Nic tu nie pasuje",
            )}
          </h2>
          <p className="mt-1">
            {t(
              search.ulubione && !favorites.length
                ? "Dotknij gwiazdki na przepisie, aby go tu zapisać."
                : "Spróbuj innego słowa albo pokaż wszystkie.",
            )}
          </p>
          <Button onClick={clear} className="mt-4">
            {t("Pokaż wszystkie przepisy")}
          </Button>
          <Chapsik className="mx-auto mt-3 w-40" />
        </div>
      )}
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={on}
      onClick={onClick}
      className={`shrink-0 rounded-full border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
    >
      {children}
    </Button>
  );
}

function Shelf({ title, entries }: { title?: string; entries: CookbookEntry[] }) {
  const { t } = useLanguage();
  const favorites = useStore((s) => s.favorites);
  return (
    <section className="mt-6">
      {title && <h2 className="mb-3 text-xl">{title}</h2>}
      <ul className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5">
        {entries.map((entry) => (
          <li key={entry.recipe.id}>
            <Link
              to="/przepis/$id"
              params={{ id: entry.recipe.id }}
              className="group block rounded-lg"
            >
              <div className="relative">
                <DishPhoto entry={entry} className="aspect-square rounded-lg" />
                {favorites.includes(entry.recipe.id) && (
                  <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-background">
                    <Star className="size-4 fill-primary text-primary" aria-hidden />
                    <span className="sr-only">{t("Ulubione")}</span>
                  </span>
                )}
              </div>
              <span className="mt-2 block font-semibold leading-snug group-hover:underline">
                {entry.recipe.name}
              </span>
              <span className="block text-muted-foreground">
                <DishLine entry={entry} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
