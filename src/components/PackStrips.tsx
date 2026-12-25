import { useState } from "react";
import { PackSizeDialog } from "@/components/PackSize";
import { Button } from "@/components/ui/button";
import { packCount, weight } from "@/lib/amounts";
import { useLanguage } from "@/lib/language";
import { weekdayName, weekdayShort } from "@/lib/week-days";
import type { PackUse, WeekSummary } from "@/lib/week-plan";

const SHOWN = 6;

/** How each opened package gets used up during the week, and the products that can't be counted yet. */
export function PackStrips({ summary }: { summary: WeekSummary }) {
  const { t } = useLanguage();
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState<{ key: string; name: string } | null>(null);
  // Whole pieces eaten at once have nothing to show.
  const opened = summary.packs.filter((p) => p.rest > 0 || p.uses.some((u) => u.amount % 1 > 0.01));
  const shown = all ? opened : opened.slice(0, SHOWN);
  return (
    <>
      {opened.length > 0 && (
        <section>
          <h2 className="text-xl">{t("Jak zużyjesz opakowania")}</h2>
          <ul className="mt-2 lg:grid lg:grid-cols-2 lg:gap-x-10">
            {shown.map((product) => (
              <PackStrip key={product.key} product={product} onEdit={() => setEditing(product)} />
            ))}
          </ul>
          {opened.length > SHOWN && (
            <Button variant="link" className="px-0" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? t("Pokaż mniej") : `${t("Pokaż wszystkie")} (${opened.length})`}
            </Button>
          )}
        </section>
      )}
      {summary.unknown.length > 0 && (
        <section>
          <h2 className="text-xl">{t("Tych nie liczymy")}</h2>
          <p className="mt-1 text-muted-foreground">
            {t("Przepisy nie podają wielkości opakowania. Dotknij produktu i wpisz swoją.")}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {summary.unknown.map((product) => (
              <li key={product.key} className="max-w-full">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(product)}
                  className="h-auto max-w-full whitespace-normal rounded-full border border-border bg-card py-1.5 text-left font-medium"
                >
                  {product.name}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PackSizeDialog product={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function PackStrip({ product, onEdit }: { product: PackUse; onEdit: () => void }) {
  const { t, locale } = useLanguage();
  const { name, pack, buy, rest, restGrams, uses } = product;
  const days = [...new Set(uses.map((u) => u.date))].map((date) => ({
    date,
    amount: uses.reduce((sum, u) => sum + (u.date === date ? u.amount : 0), 0),
  }));
  const last = weekdayName(days.at(-1)!.date, locale);
  return (
    <li className="border-b border-border py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold leading-snug">{name}</span>
        <Button
          variant="link"
          size="sm"
          className="-my-2 shrink-0 px-0 font-normal"
          aria-label={`${name}: ${t("zmień wielkość opakowania")}`}
          onClick={onEdit}
        >
          {packCount(buy, pack.unit, t)} {t("po")} {weight(pack.size, locale)}
        </Button>
      </div>
      <div aria-hidden className="mt-1 flex h-8 gap-0.5 overflow-hidden rounded-md text-xs font-semibold">
        {days.map(({ date, amount }) => (
          <span
            key={date}
            style={{ flexGrow: amount, flexBasis: 0 }}
            className="grid min-w-0 place-items-center overflow-hidden bg-primary text-primary-foreground"
          >
            {amount / (buy || 1) > 0.09 && weekdayShort(date, locale)}
          </span>
        ))}
        {rest > 0 && (
          <span
            style={{ flexGrow: rest, flexBasis: 0 }}
            className="grid min-w-0 place-items-center overflow-hidden bg-highlight-soft bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_12px)] text-foreground"
          >
            {rest / buy > 0.2 && t("reszta")}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {rest > 0 ? `${t("Zostanie")} ${weight(restGrams, locale)}` : t("Zużyjesz w całości")}. {t("Ostatni raz:")}{" "}
        {last}.
      </p>
    </li>
  );
}
