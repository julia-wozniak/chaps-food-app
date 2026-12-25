import { useState } from "react";
import { DishPhoto } from "@/components/DishPhoto";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { actions } from "@/lib/app-store";
import { simplestFor } from "@/lib/cookbook";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { showToast } from "@/lib/toast";

/** For a day without energy: three dishes with the least work. Changes this one meal today. */
export function HardDay({
  date,
  meal,
  currentId,
}: {
  date: string;
  meal: MealCategory;
  currentId: string;
}) {
  const { t } = useLanguage();
  const { rows, isLoading, isError } = useApprovedRecipes();
  const [open, setOpen] = useState(false);
  const options = simplestFor(meal, rows);
  return (
    <section>
      <h2 className="text-xl">{t("Trudny dzień?")}</h2>
      <p className="mt-1 text-muted-foreground">
        {t("Pokażemy dania, przy których jest najmniej pracy. Reszta planu się nie zmieni.")}
      </p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="mt-3 w-full" disabled={isLoading || isError}>
            {t("Pokaż najprostsze")}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("Najprostsze")}: {t(MEAL_LABELS[meal]).toLowerCase()}
            </DialogTitle>
            <DialogDescription>
              {t(
                options[0]?.row
                  ? "Z Twojego planu. Wybierz jedno, a zmieni się tylko dzisiejszy posiłek."
                  : "Wybierz jedno, a zmieni się tylko dzisiejszy posiłek.",
              )}
            </DialogDescription>
          </DialogHeader>
          <ul>
            {options.map((entry) => {
              const { id, name, time, steps, ingredients } = entry.recipe;
              const current = id === currentId;
              return (
                <li key={id} className="border-b border-border last:border-0">
                  <Button
                    variant="ghost"
                    aria-pressed={current}
                    onClick={() => {
                      setOpen(false);
                      if (current) return;
                      actions.setSelection(date, meal, id);
                      showToast(t("Zmieniono tylko dzisiejszy posiłek."), () =>
                        actions.setSelection(date, meal, currentId),
                      );
                    }}
                    className="h-auto w-full justify-start gap-3.5 whitespace-normal px-1 py-2.5 text-left font-normal"
                  >
                    <DishPhoto entry={entry} className="size-18 shrink-0 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[
                          time && `${time} min`,
                          `${t("kroki")}: ${steps.length}`,
                          `${t("składniki")}: ${ingredients.length}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {current && (
                        <span className="block text-sm font-semibold text-primary">
                          {t("To masz dziś w planie")}
                        </span>
                      )}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </section>
  );
}
