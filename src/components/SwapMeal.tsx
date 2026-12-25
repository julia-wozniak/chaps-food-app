import { useState, type ReactNode } from "react";
import { FodmapBadge } from "@/components/FodmapBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { actions } from "@/lib/app-store";
import { MEAL_LABELS, MEAL_ORDER, RECIPES, sourceFor, type MealCategory } from "@/lib/diet-data";
import { recipeRisk } from "@/lib/fodmap-risk";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { importedRowToRecipe, isImportedEntryId } from "@/lib/meal-entry";

/** Lets the user put another dish in one meal of one day. The trigger is the child button. */
export function SwapMeal({
  category,
  date,
  currentId,
  onSwapped,
  children,
}: {
  category: MealCategory;
  date: string;
  currentId: string;
  onSwapped?: (id: string) => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { rows: importedRows } = useApprovedRecipes();
  const [open, setOpen] = useState(false);
  const firstTab = () => (isImportedEntryId(currentId) ? "imported" : sourceFor(category));
  const [sourceCat, setSourceCat] = useState<MealCategory | "all" | "imported">(firstTab);
  const importedOptions = importedRows.map((row) => ({
    r: importedRowToRecipe(row),
    from: null,
  }));
  const options =
    sourceCat === "imported"
      ? importedOptions
      : sourceCat === "all"
        ? [
            ...MEAL_ORDER.flatMap((c) =>
              RECIPES[c].map((r) => ({ r, from: c as MealCategory | null })),
            ),
            ...importedOptions,
          ]
        : RECIPES[sourceCat].map((r) => ({ r, from: sourceCat as MealCategory | null }));

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setSourceCat(firstTab());
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Wymie\u0144 na inn\u0105 propozycj\u0119")}</DialogTitle>
        </DialogHeader>
        <div className="mt-2 rounded-lg border border-warning/40 bg-warning-soft p-3 text-xs text-warning-foreground">
          {" "}
          {t(
            "Na diecie low FODMAP nie korzystaj z og\xF3lnych automatycznych zamiennik\xF3w \u2013 zawsze weryfikuj z tabelami FODMAP.",
          )}
        </div>
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-semibold text-muted-foreground">
            {" "}
            {t("Wybierz z pory dnia")}
          </div>
          <div className="flex flex-wrap gap-1">
            {(["all", ...(importedRows.length ? (["imported"] as const) : []), ...MEAL_ORDER] as const).map(
            (c) => {
              const active = sourceCat === c;
              const label =
                c === "all"
                  ? t("Wszystko")
                  : c === "imported"
                    ? t("Twoje przepisy z PDF")
                    : c === category
                      ? `${MEAL_LABELS[c]} (ta pora)`
                      : MEAL_LABELS[c];
              return (
                <Button
                  variant="ghost"
                  key={c}
                  aria-pressed={active}
                  onClick={() => setSourceCat(c)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {t(label)}
                </Button>
              );
            })}
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {options.map(({ r, from }) => {
            return (
              <Button
                variant="ghost"
                key={r.id}
                onClick={() => {
                  actions.setSelection(date, category, r.id);
                  setOpen(false);
                  onSwapped?.(r.id);
                }}
                aria-pressed={r.id === currentId}
                className={`flex w-full flex-col items-stretch gap-1 rounded-lg border p-3 text-left whitespace-normal h-auto justify-start transition-colors ${
                  r.id === currentId
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-accent"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-medium">{r.name}</div>
                  <FodmapBadge level={recipeRisk(r)} className="shrink-0" />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {r.macros.kcal > 0 && (
                    <>
                      {r.macros.kcal} kcal · B {r.macros.protein}g · T {r.macros.fat}g · W{" "}
                      {r.macros.carbs}g
                    </>
                  )}
                </div>
                {from && from !== category && (
                  <div className="mt-1 inline-block rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {" "}
                    {t("z:")}
                    {t(MEAL_LABELS[from])}
                  </div>
                )}
              </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
