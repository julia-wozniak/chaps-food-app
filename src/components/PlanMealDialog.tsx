import { useMemo, useState } from "react";
import { DishPhoto } from "@/components/DishPhoto";
import { Chip } from "@/components/Chip";
import { FodmapBadge } from "@/components/FodmapBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { weight } from "@/lib/amounts";
import { actions, mealKey, todayISO, useStore } from "@/lib/app-store";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { recipeRisk } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";
import { showToast } from "@/lib/toast";
import type { useWeek } from "@/lib/use-week";
import { weekdayName } from "@/lib/week-days";
import { rankSwaps, summarizeWeek } from "@/lib/week-plan";

export type PlanCell = { date: string; slot: MealCategory };

/** Change one meal of the week: another dish, or another day for the same dish. */
export function PlanMealDialog({
  cell,
  week,
  onClose,
}: {
  cell: PlanCell | null;
  week: ReturnType<typeof useWeek>;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(cell)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {cell && <Content key={mealKey(cell.date, cell.slot)} cell={cell} week={week} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function Content({
  cell,
  week,
  onClose,
}: {
  cell: PlanCell;
  week: ReturnType<typeof useWeek>;
  onClose: () => void;
}) {
  const { t, locale } = useLanguage();
  const { date, slot } = cell;
  const { plan, pools, dishes, packs, people, entries, isEaten } = week;
  const locked = useStore((s) => s.locked);
  const [move, setMove] = useState(false);
  const [everything, setEverything] = useState(false);
  const currentId = plan[date]?.[slot];
  const current = currentId ? entries.get(currentId) : undefined;
  const today = todayISO();
  const others = Object.keys(plan).filter((d) => d !== date && d >= today && !isEaten(d, slot));
  const canMove = Boolean(current) && date >= today && !isEaten(date, slot) && others.length > 0;

  const now = useMemo(() => summarizeWeek(plan, dishes, packs, people).restGrams, [plan, dishes, packs, people]);
  const options = useMemo(
    () => rankSwaps(plan, { date, slot }, everything ? dishes : (pools[slot] ?? []), dishes, packs, people),
    [plan, date, slot, everything, dishes, pools, packs, people],
  );

  const swapWith = (other: string) => {
    const isLocked = (d: string) => locked.includes(mealKey(d, slot));
    const [here, there] = [isLocked(date), isLocked(other)];
    const undoPlan = actions.applyPlan({
      [date]: { [slot]: plan[other][slot] },
      [other]: { [slot]: currentId },
    });
    // A lock belongs to the dish, so it moves with it.
    const setLocks = (a: boolean, b: boolean) => {
      if (here === there) return;
      actions.setLocked(date, slot, a);
      actions.setLocked(other, slot, b);
    };
    setLocks(there, here);
    showToast(`${t("Przeniesione:")} ${weekdayName(other, locale)}.`, () => {
      undoPlan();
      setLocks(here, there);
    });
    onClose();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="first-letter:uppercase">
          {weekdayName(date, locale)}, {t(MEAL_LABELS[slot]).toLowerCase()}
        </DialogTitle>
        <DialogDescription>
          {current?.recipe.name ?? t("Tego przepisu już nie ma.")}
        </DialogDescription>
      </DialogHeader>
      {canMove && (
        <div role="group" aria-label={t("Co zmienić")} className="flex flex-wrap gap-2">
          <Chip on={!move} onClick={() => setMove(false)}>
            {t("Zamień danie")}
          </Chip>
          <Chip on={move} onClick={() => setMove(true)}>
            {t("Przenieś na inny dzień")}
          </Chip>
        </div>
      )}
      {move && canMove ? (
        <>
          <p className="text-sm text-muted-foreground">{t("Te dwa dania zamienią się miejscami.")}</p>
          <ul>
            {others.map((other) => (
              <li key={other} className="border-b border-border last:border-0">
                <Button
                  variant="ghost"
                  onClick={() => swapWith(other)}
                  className="h-auto min-h-14 w-full flex-col items-start justify-center gap-0 whitespace-normal px-1 py-2.5 text-left font-normal"
                >
                  <span className="font-semibold first-letter:uppercase">{weekdayName(other, locale)}</span>
                  <span className="text-sm text-muted-foreground">
                    {entries.get(plan[other][slot] ?? "")?.recipe.name ?? t("Tego przepisu już nie ma.")}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {t("Na górze są dania, po których zostanie najmniej. Teraz w tym tygodniu zostanie")}{" "}
            {weight(now, locale)}.
          </p>
          <ul>
            {options.map(({ dish, restGrams, repeats }) => {
              const entry = entries.get(dish.id)!;
              return (
                <li key={dish.id} className="border-b border-border last:border-0">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const undo = actions.applyPlan({ [date]: { [slot]: dish.id } });
                      showToast(t("Danie zamienione."), undo);
                      onClose();
                    }}
                    className="h-auto w-full justify-start gap-3.5 whitespace-normal px-1 py-2.5 text-left font-normal"
                  >
                    <DishPhoto entry={entry} className="size-18 shrink-0 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{dish.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[
                          entry.recipe.macros.kcal > 0 && `${entry.recipe.macros.kcal}\u00a0kcal`,
                          `${t("zostanie")} ${weight(restGrams, locale)}`,
                          repeats > 0 && `${t("już w planie:")} ${repeats}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      <FodmapBadge level={recipeRisk(entry.recipe)} className="mt-1" />
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
          {!everything && (
            <Button variant="outline" onClick={() => setEverything(true)}>
              {t("Pokaż dania z innych posiłków")}
            </Button>
          )}
        </>
      )}
    </>
  );
}
