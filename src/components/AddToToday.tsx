import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { actions, todayISO, useDay, useMealSlots } from "@/lib/app-store";
import { findEntry } from "@/lib/cookbook";
import { DEFAULT_SELECTION, MEAL_LABELS } from "@/lib/diet-data";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { showToast } from "@/lib/toast";

/** Puts a dish from the cookbook into one of today's meals, showing what it replaces. */
export function AddToToday({ id }: { id: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const date = todayISO();
  const day = useDay(date);
  const slots = useMealSlots();
  const { rows } = useApprovedRecipes();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex-1">
          <CalendarPlus aria-hidden /> {t("Dodaj na dziś")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Do którego posiłku?")}</DialogTitle>
          <DialogDescription>{t("Danie zastąpi to, które masz tam teraz.")}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {slots.map((slot) => {
            const previous = day.selection[slot] ?? DEFAULT_SELECTION[slot];
            const name = findEntry(previous, rows)?.recipe.name ?? t("Tego przepisu już nie ma.");
            return (
              <li key={slot}>
                <Button
                  variant="outline"
                  onClick={() => {
                    actions.setSelection(date, slot, id);
                    setOpen(false);
                    showToast(`${t("Dodane na dziś")}: ${t(MEAL_LABELS[slot])}`, () =>
                      actions.setSelection(date, slot, previous),
                    );
                  }}
                  className="h-auto w-full flex-col items-start gap-0 whitespace-normal text-left"
                >
                  <span>{t(MEAL_LABELS[slot])}</span>
                  <span className="text-sm font-normal text-muted-foreground">
                    {t(previous === id ? "To danie już tu jest" : "Teraz:")}
                    {previous === id ? "" : ` ${name}`}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
