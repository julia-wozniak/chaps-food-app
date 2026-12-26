import { createFileRoute, Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Check, ChefHat, Minus, Plus, Repeat, Star } from "lucide-react";
import { AddToToday } from "@/components/AddToToday";
import { AppShell } from "@/components/AppShell";
import { DishPhoto } from "@/components/DishPhoto";
import { DishLine } from "@/components/DishRow";
import { FodmapBadge } from "@/components/FodmapBadge";
import { IngredientRow } from "@/components/IngredientRow";
import { RecipeGate } from "@/components/RecipeGate";
import { SwapMeal } from "@/components/SwapMeal";
import { Button } from "@/components/ui/button";
import { actions, MAX_PEOPLE, useDay, useHydrated, useStore } from "@/lib/app-store";
import { recipeComment, type CookbookEntry } from "@/lib/cookbook";
import { DEFAULT_SELECTION, type MealCategory } from "@/lib/diet-data";
import { recipeRisk } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";
import { stepText } from "@/lib/portions";
import { recipeSearch } from "@/lib/recipe-search";

export const Route = createFileRoute("/przepis/$id")({
  validateSearch: recipeSearch,
  head: () => ({
    meta: [
      { title: "CHAPS – Przepis" },
      { name: "description", content: "Składniki, porcje i przygotowanie krok po kroku." },
    ],
  }),
  component: RecipePage,
});

function RecipePage() {
  const { id } = Route.useParams();
  const hydrated = useHydrated();
  return (
    <AppShell wide>
      {hydrated && <RecipeGate id={id}>{(entry) => <RecipeView entry={entry} />}</RecipeGate>}
    </AppShell>
  );
}

function RecipeView({ entry }: { entry: CookbookEntry }) {
  const { t } = useLanguage();
  const { recipe, row } = entry;
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const people = useStore((s) => s.people);
  const isFavorite = useStore((s) => s.favorites.includes(recipe.id));
  const portions = search.porcje ?? people;
  const setPortions = (porcje: number) =>
    void navigate({ search: (prev) => ({ ...prev, porcje }), replace: true, resetScroll: false });
  const comment = row ? recipeComment(row.recipe) : "";
  const { kcal, protein, fat, carbs } = recipe.macros;

  return (
    <article className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-x-12">
      <div className="relative -mx-5 -mt-1 sm:mx-0">
        <DishPhoto
          entry={entry}
          credit
          eager
          className="aspect-square sm:aspect-[16/10] sm:rounded-2xl lg:aspect-square"
        />
        <BackButton />
      </div>

      <header className="pt-5 lg:pt-0">
        <span className="text-muted-foreground">
          <DishLine entry={entry} meal={search.posilek} />
        </span>
        <div className="mt-1 flex items-start gap-3">
          <h1 className="flex-1 text-[1.85rem] leading-tight lg:text-4xl">{recipe.name}</h1>
          <Button
            variant="ghost"
            size="icon"
            aria-pressed={isFavorite}
            aria-label={t("Ulubione")}
            title={isFavorite ? t("Usuń z ulubionych") : t("Dodaj do ulubionych")}
            onClick={() => actions.toggleFavorite(recipe.id)}
            className="text-primary"
          >
            <Star aria-hidden className={`!size-6 ${isFavorite ? "fill-current" : ""}`} />
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {row && (
            <span className="rounded-full bg-source-soft px-2.5 py-1 text-xs font-semibold text-source-foreground">
              {t("Z Twojego PDF")}
              {row.recipe.pages.length > 0 && `, ${t("strona")} ${row.recipe.pages.join(", ")}`}
              {row.recipe.day && ` · ${row.recipe.day}`}
            </span>
          )}
          <Link to="/fodmap" className="rounded-full" title={t("Skąd to wiemy?")}>
            <FodmapBadge level={recipeRisk(recipe)} />
          </Link>
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {recipe.steps.length > 0 && (
            <Button asChild className="w-full">
              <Link
                to="/gotuj/$id"
                params={{ id: recipe.id }}
                search={{ ...search, porcje: portions }}
              >
                <ChefHat aria-hidden /> {t("Gotuj krok po kroku")}
              </Link>
            </Button>
          )}
          {search.date && search.posilek ? (
            <PlannedActions id={recipe.id} date={search.date} meal={search.posilek} />
          ) : (
            <AddToToday id={recipe.id} />
          )}
        </div>
      </header>

      <section className="mt-9" aria-labelledby="ingredients">
        <div className="flex items-center justify-between gap-3">
          <h2 id="ingredients" className="text-2xl">
            {t("Składniki")}
          </h2>
          <div role="group" aria-label={t("Porcje")} className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label={t("Mniej porcji")}
              disabled={portions <= 1}
              onClick={() => setPortions(portions - 1)}
              className="rounded-full"
            >
              <Minus aria-hidden />
            </Button>
            <span role="status" className="min-w-9 text-center text-lg font-bold">
              <span className="sr-only">{t("Porcje")}: </span>
              {portions}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label={t("Więcej porcji")}
              disabled={portions >= MAX_PEOPLE}
              onClick={() => setPortions(portions + 1)}
              className="rounded-full"
            >
              <Plus aria-hidden />
            </Button>
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {portions === 1
            ? t("1 to ilości dokładnie z przepisu.")
            : `${t("Ilości z przepisu pomnożone przez")} ${portions}. ${t("W opisie kroków zostają takie jak w przepisie.")}`}
        </p>
        {row?.recipe.servings && (
          <p className="mt-1 text-sm font-semibold">
            {t("Liczba porcji w PDF")}: {row.recipe.servings}
          </p>
        )}
        <ul className="mt-2">
          {recipe.ingredients.map((i, index) => (
            <IngredientRow key={index} name={i.name} amount={i.amount} portions={portions} />
          ))}
        </ul>
      </section>

      <div className="mt-9 space-y-8">
        <section aria-labelledby="steps">
          <h2 id="steps" className="text-2xl">
            {t("Przygotowanie")}
          </h2>
          {recipe.steps.length > 0 ? (
            <ol className="mt-4 space-y-5">
              {recipe.steps.map((step, index) => (
                <li key={index} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3">
                  <span className="font-display text-2xl font-bold leading-none text-primary">
                    {index + 1}
                  </span>
                  <p className="whitespace-pre-line">{stepText(step, index)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-muted-foreground">
              {t("Ten przepis nie ma opisu przygotowania.")}
            </p>
          )}
        </section>
        {comment && (
          <section className="rounded-lg bg-source-soft p-4">
            <h2 className="text-lg">{t("Uwagi z PDF")}</h2>
            <p className="mt-1 whitespace-pre-line">{comment}</p>
          </section>
        )}
        {(kcal > 0 || protein > 0 || fat > 0 || carbs > 0) && (
          <section>
            <h2 className="text-lg">{t(row ? "Wartości podane w PDF" : "Wartości odżywcze")}</h2>
            {portions > 1 && (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Dla ilości z przepisu, bez mnożenia przez porcje.")}
              </p>
            )}
            <dl className="mt-2 grid grid-cols-4 gap-2 text-center">
              {(
                [
                  ["Kalorie", kcal, "kcal"],
                  ["Białko", protein, "g"],
                  ["Tłuszcz", fat, "g"],
                  ["Węgle", carbs, "g"],
                ] as const
              ).map(([label, value, unit]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                  <dd className="font-bold">{value > 0 ? `${value} ${unit}` : "–"}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </article>
  );
}

function BackButton() {
  const { t } = useLanguage();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <Button
      size="icon"
      aria-label={t("Wstecz")}
      onClick={() => (canGoBack ? router.history.back() : void router.navigate({ to: "/posilki" }))}
      className="absolute left-4 top-4 rounded-full bg-background text-foreground hover:bg-accent"
    >
      <ArrowLeft aria-hidden className="!size-5" />
    </Button>
  );
}

/** For a dish opened from the plan: mark that meal as eaten or put another dish in it. */
function PlannedActions({ id, date, meal }: { id: string; date: string; meal: MealCategory }) {
  const { t } = useLanguage();
  const navigate = Route.useNavigate();
  const day = useDay(date);
  // The plan may have changed since this address was opened.
  if ((day.selection[meal] ?? DEFAULT_SELECTION[meal]) !== id) return <AddToToday id={id} />;
  const eaten = Boolean(day.eaten[meal]);
  return (
    <>
      <Button
        variant={eaten ? "secondary" : "outline"}
        aria-pressed={eaten}
        onClick={() => actions.setEaten(date, meal, !eaten)}
        className="flex-1"
      >
        <Check aria-hidden /> {t("Zjedzone")}
      </Button>
      <SwapMeal
        date={date}
        category={meal}
        currentId={id}
        onSwapped={(next) =>
          void navigate({
            to: "/przepis/$id",
            params: { id: next },
            search: { date, posilek: meal },
            replace: true,
          })
        }
      >
        <Button variant="outline" className="flex-1">
          <Repeat aria-hidden /> {t("Zamień")}
        </Button>
      </SwapMeal>
    </>
  );
}
