import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { actions, useDay } from "@/lib/app-store";
import { DRINK_TYPES, DRINK_LABELS, type DrinkType } from "@/lib/daily-journal";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function DrinkTracker({ date }: { date: string }) {
  const { t } = useLanguage();
  const day = useDay(date);
  const [type, setType] = useState<DrinkType>("water");
  const [amount, setAmount] = useState("250");
  const ml = Number(amount),
    valid = Number.isFinite(ml) && ml > 0 && ml <= 2000;
  return (
    <section className="space-y-3 border-b border-border py-4">
      <h2 className="text-sm font-semibold">{t("Napoje")}</h2>
      <div className="grid grid-cols-[minmax(0,1fr)_100px] items-end gap-2">
        <Select value={type} onValueChange={(v) => setType(v as DrinkType)}>
          <SelectTrigger aria-label={t("Rodzaj napoju")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DRINK_TYPES.map((v) => (
              <SelectItem key={v} value={v}>
                {t(DRINK_LABELS[v])}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <label className="text-xs">
          ml
          <Input
            aria-label={t("Ilość napoju (ml)")}
            type="number"
            min={1}
            max={2000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          disabled={!valid}
          onClick={() => actions.removeDrink(date, type, ml)}
        >
          <Minus className="h-4 w-4" />
          {t("Cofnij napój")}
        </Button>
        <Button disabled={!valid} onClick={() => actions.addDrink(date, type, ml)}>
          <Plus className="h-4 w-4" />
          {t("Dodaj napój")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {DRINK_TYPES.map((v) => {
          const total = (day.drinks ?? [])
            .filter((d) => d.type === v)
            .reduce((n, d) => n + d.ml, 0);
          return total ? (
            <span key={v}>
              {t(DRINK_LABELS[v])}: {total} ml
            </span>
          ) : null;
        })}
      </div>
    </section>
  );
}
