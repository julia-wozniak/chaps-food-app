import { useLanguage } from "@/lib/language";
import { Link } from "@tanstack/react-router";
import { LoaderCircle, UtensilsCrossed } from "lucide-react";
import { importedRecipeMeta } from "@/lib/imported-recipe-meta";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { actions, todayISO, useDay, useMealSlots } from "@/lib/app-store";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import {
  findSlotForEntry,
  inferSlotFromLabel,
  importedEntryId,
  importedRowToRecipe,
} from "@/lib/meal-entry";
import { Button } from "@/components/ui/button";
import { useAuthState } from "@/lib/auth-state";
import { RecipePhoto } from "@/components/RecipePhoto";
import { RecipeCard } from "@/components/RecipeCard";

export function ImportedRecipeCollection({ filters }: { filters: string[] }) {
  const { t } = useLanguage();
  const { userId, ready } = useAuthState();
  return (
    <section className="mt-7 space-y-4 border-t border-border pt-6">
      <h2 className="text-xl">{t("Twoje przepisy z PDF")}</h2>
      {!ready ? (
        <Loading />
      ) : !userId ? (
        <Button asChild variant="outline">
          <Link to="/auth">{t("Zaloguj si\u0119, aby zobaczy\u0107 swoje przepisy")}</Link>
        </Button>
      ) : (
        <Collection filters={filters} />
      )}
    </section>
  );
}

function Loading() {
  const { t } = useLanguage();
  return (
    <LoaderCircle
      aria-label={t("Wczytywanie przepisów")}
      className="h-5 w-5 animate-spin motion-reduce:animate-none text-muted-foreground"
    />
  );
}

function Collection({ filters }: { filters: string[] }) {
  const { t } = useLanguage();
  const { rows, isLoading, isError, refetch } = useApprovedRecipes();
  const date = todayISO();
  const day = useDay(date);
  const slots = useMealSlots();

  if (isError)
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          {t("Nie udało się wczytać Twoich przepisów.")}
        </p>
        <Button variant="outline" onClick={() => void refetch()}>
          {t("Spr\xF3buj ponownie")}
        </Button>
      </div>
    );
  if (isLoading) return <Loading />;
  if (!rows.length)
    return (
      <p className="text-sm text-muted-foreground">
        {t("Nie masz jeszcze zatwierdzonych przepis\xF3w z PDF.")}
      </p>
    );

  const visible = rows.filter((row) =>
    filters.every((filter) =>
      row.recipe.ingredients.some((ingredient) =>
        ingredient.name.toLocaleLowerCase("pl").includes(filter.toLocaleLowerCase("pl")),
      ),
    ),
  );
  if (!visible.length)
    return (
      <p className="text-sm text-muted-foreground">
        {t("\u017Baden zapisany przepis nie zawiera wybranych produkt\xF3w.")}
      </p>
    );

  const pending = slots.find((slot) => !day.eaten[slot]);

  return (
    <div className="grid gap-4">
      {visible.map((row) => {
        const entryId = importedEntryId(row.id);
        const assigned = findSlotForEntry(day.selection, slots, entryId);
        const target: MealCategory =
          assigned ?? inferSlotFromLabel(importedRecipeMeta(row.recipe).label, slots) ?? pending ?? slots[0];
        return (
          <div key={row.id} className="space-y-1">
            <RecipeCard
              recipe={importedRowToRecipe(row)}
              category={target}
              date={date}
              eaten={assigned ? Boolean(day.eaten[target]) : false}
              importedRows={rows}
              onToggleEaten={() => {
                if (assigned) actions.toggleEaten(date, target);
                else {
                  actions.setSelection(date, target, entryId);
                  actions.setEaten(date, target, true);
                }
              }}
              photo={
                <div className="relative h-full w-full">
                  <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                    <UtensilsCrossed className="h-8 w-8" aria-hidden />
                  </div>
                  <div className="absolute inset-0">
                    {row.import_id && (
                      <RecipePhoto importId={row.import_id} recipe={row.recipe} cover />
                    )}
                  </div>
                </div>
              }
            />
            {!assigned && (
              <p className="px-1 text-xs text-muted-foreground">
                {t("Oznaczenie doda ten posi\u0142ek do:")} {t(MEAL_LABELS[target])}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
