import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";

/** A planned recipe that can't be shown. Says so instead of hiding the meal or showing another dish. */
export function MissingMeal({ category }: { category: MealCategory }) {
  const { t } = useLanguage();
  const { isLoading, isError } = useApprovedRecipes();
  if (isLoading)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t("Wczytywanie przepisów")}
      </p>
    );
  return (
    <div className="space-y-3 rounded-xl border border-dashed border-input p-4">
      <p className="text-sm">
        <strong>{t(MEAL_LABELS[category])}:</strong>{" "}
        {t(isError ? "Nie udało się wczytać Twoich przepisów." : "Tego przepisu już nie ma.")}
      </p>
      <Button asChild variant="outline">
        <Link to="/tydzien">{t("Wybierz inny w Planie")}</Link>
      </Button>
    </div>
  );
}
