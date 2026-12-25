import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Chapsik } from "@/components/Brand";
import { MissingMeal } from "@/components/MissingMeal";
import { PackSizeForm } from "@/components/PackSize";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { shoppingAmount } from "@/lib/amounts";
import { actions, useStore } from "@/lib/app-store";
import { MEAL_LABELS } from "@/lib/diet-data";
import { useLanguage } from "@/lib/language";
import { productFacts } from "@/lib/product-facts";
import { shoppingLists, type ShoppingItem, type ShoppingStatus } from "@/lib/shopping";
import { useShoppingTicks } from "@/lib/shopping-ticks";
import { useWeek } from "@/lib/use-week";
import { weekdayName } from "@/lib/week-days";
import type { WeekPlan } from "@/lib/week-plan";

const ALWAYS = "always";

/** One list for the chosen days, without meals already eaten. Ticks and "Mam" are kept on this device. */
export function ShoppingList({ dates }: { dates: string[] }) {
  const { t, locale } = useLanguage();
  const { recipes, dishes, entries, packs, plan, slots, people, isEaten } = useWeek(dates);
  const atHome = useStore((s) => s.atHome);
  const { isBought, setBought } = useShoppingTicks(dates);
  const [detail, setDetail] = useState<ShoppingItem | null>(null);

  const status = useCallback(
    (key: string, date: string): ShoppingStatus => {
      if (isBought(key, date)) return "bought";
      const until = atHome[key];
      return until && (until === ALWAYS || date <= until) ? "home" : "buy";
    },
    [isBought, atHome],
  );
  const uneaten = Object.fromEntries(
    dates.map((date) => [
      date,
      Object.fromEntries(Object.entries(plan[date]).filter(([slot]) => !isEaten(date, slot as never))),
    ]),
  ) as WeekPlan;
  const lists = shoppingLists(uneaten, dishes, packs, people, status);
  const missing = useMemo(
    () => slots.filter((slot) => dates.some((date) => !entries.has(plan[date][slot] ?? ""))),
    [slots, dates, plan, entries],
  );

  // Built-in dishes would be a wrong list for someone whose own recipes are still loading.
  if (recipes.isLoading)
    return (
      <p role="status" className="text-muted-foreground">
        {t("Wczytywanie przepisów")}
      </p>
    );

  const left = lists.buy.reduce((n, { items }) => n + items.length, 0);
  const done = lists.bought.length;
  const days = (item: ShoppingItem) => item.uses.map((use) => use.date);
  const haveIt = (item: ShoppingItem) =>
    actions.setAtHome(item.key, productFacts(item.name).short ? dates.at(-1)! : ALWAYS);

  const row = (item: ShoppingItem, ticked: boolean, side: ReactNode) => (
    <li key={item.key} className="flex break-inside-avoid items-center border-b border-border">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
        <input
          type="checkbox"
          checked={ticked}
          onChange={() => setBought(item.key, days(item), !ticked)}
          className="size-6 shrink-0 accent-primary"
        />
        <span className="min-w-0">
          <span className={`block font-semibold leading-snug ${ticked ? "text-muted-foreground line-through" : ""}`}>
            {item.name}
          </span>
          <span className="block text-sm text-muted-foreground">{shoppingAmount(item, t, locale)}</span>
        </span>
      </label>
      {side}
    </li>
  );
  const info = (item: ShoppingItem) => (
    <Button
      variant="ghost"
      size="icon"
      className="-mr-2 text-muted-foreground"
      aria-label={`${item.name}: ${t("do czego i ile")}`}
      onClick={() => setDetail(item)}
    >
      <Info aria-hidden />
    </Button>
  );

  return (
    <div>
      {missing.length > 0 && (
        <div className="mb-5 space-y-3">
          {missing.map((slot) => (
            <MissingMeal key={slot} category={slot} />
          ))}
        </div>
      )}
      {left + done > 0 && (
        <>
          <p role="status" className="mb-2 text-sm text-muted-foreground">
            {t("Kupione:")} {done} / {left + done}
            {people > 1 && `. ${t("Ilości dla osób:")} ${people}`}
          </p>
          <Progress aria-label={t("Kupione produkty")} value={(done / (left + done)) * 100} />
        </>
      )}
      {left === 0 && (
        <div className="mt-6 rounded-2xl bg-highlight-soft px-6 pt-6 text-center">
          <h2 className="text-xl">{t(done > 0 ? "Wszystko w koszyku." : "Nic do kupienia.")}</h2>
          <Chapsik className="mx-auto mt-2 w-44" />
        </div>
      )}
      <div className="lg:columns-2 lg:gap-12">
        {lists.buy.map(({ aisle, items }) => (
          <section key={aisle} className="pt-6">
            <h2 className="break-after-avoid text-xl">{t(aisle)}</h2>
            <ul>
              {items.map((item) =>
                row(
                  item,
                  false,
                  <>
                    <Button
                      variant="link"
                      size="sm"
                      className="shrink-0 px-2.5"
                      aria-label={`${t("Mam w domu")}: ${item.name}`}
                      onClick={() => haveIt(item)}
                    >
                      {t("Mam")}
                    </Button>
                    {info(item)}
                  </>,
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
      {done > 0 && (
        <section className="pt-8">
          <h2 className="text-xl">{t("Kupione")}</h2>
          <ul className="lg:columns-2 lg:gap-12">{lists.bought.map((item) => row(item, true, info(item)))}</ul>
        </section>
      )}
      {lists.home.length > 0 && (
        <section className="pt-8">
          <h2 className="text-xl">{t("Mam w domu")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Produkty trwałe zostają tu na stałe, świeże tylko na wybrane dni.")}
          </p>
          <ul className="mt-1 lg:columns-2 lg:gap-12">
            {lists.home.map((item) => (
              <li
                key={item.key}
                className="flex min-h-14 break-inside-avoid items-center justify-between gap-3 border-b border-border py-1"
              >
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{item.name}</span>
                  <span className="block text-sm text-muted-foreground">{shoppingAmount(item, t, locale)}</span>
                </span>
                <Button
                  variant="link"
                  size="sm"
                  className="shrink-0 px-2.5"
                  aria-label={`${t("Jednak kup")}: ${item.name}`}
                  onClick={() => actions.setAtHome(item.key, null)}
                >
                  {t("Jednak kup")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.name}</DialogTitle>
                <DialogDescription>{shoppingAmount(detail, t, locale)}</DialogDescription>
              </DialogHeader>
              <ul>
                {detail.uses.map((use, index) => (
                  <li key={index} className="flex justify-between gap-4 border-b border-border py-2.5">
                    <span className="min-w-0">
                      <span className="block text-sm text-muted-foreground first-letter:uppercase">
                        {weekdayName(use.date, locale)}, {t(MEAL_LABELS[use.meal]).toLowerCase()}
                      </span>
                      <span className="block leading-snug">{use.dish}</span>
                    </span>
                    <span className="max-w-[45%] text-right font-semibold">{use.amount}</span>
                  </li>
                ))}
              </ul>
              <PackSizeForm product={detail.key} onDone={() => setDetail(null)} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
