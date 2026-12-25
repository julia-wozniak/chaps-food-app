import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { FodmapShape } from "@/components/FodmapBadge";
import { FodmapLimits } from "@/components/FodmapPortion";
import { Button } from "@/components/ui/button";
import { ingredientRisk, RISK_META } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";
import { INGREDIENT_SWAPS } from "@/lib/meal-media";
import { scaleAmount } from "@/lib/portions";

/** One ingredient. The FODMAP level is for the amount in the recipe, so cooking for more people doesn't change it. */
export function IngredientRow({
  name,
  amount,
  portions = 1,
}: {
  name: string;
  amount: string;
  portions?: number;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const swaps = INGREDIENT_SWAPS[name];
  const hasSwaps = swaps && swaps.length > 0;
  const { level, product } = ingredientRisk(name, amount);
  const meta = RISK_META[level];
  const canOpen = hasSwaps || !!product;

  return (
    <li className="border-b border-border/50">
      <Button
        variant="ghost"
        onClick={() => canOpen && setOpen((o) => !o)}
        disabled={!canOpen}
        aria-expanded={canOpen ? open : undefined}
        className={`grid h-auto w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 whitespace-normal px-0 py-3 text-left disabled:opacity-100 ${canOpen ? "hover:bg-accent/40 cursor-pointer" : "cursor-default"}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span title={t(meta.label)}>
            <FodmapShape level={level} />
            <span className="sr-only">{t(meta.label)}: </span>
          </span>
          {hasSwaps && <ArrowLeftRight className="h-3 w-3 flex-shrink-0 text-primary" />}
          <span>{name}</span>
        </span>
        <span className="max-w-44 text-right font-semibold">{scaleAmount(amount, portions)}</span>
      </Button>
      {open && canOpen && (
        <div className="mb-2 space-y-2 rounded-lg bg-accent/40 p-2 text-xs">
          {product && (
            <div>
              <div className="mb-1 font-medium text-muted-foreground">
                {t("Porcja w gramach")} <span className="opacity-70">({product.name})</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <FodmapLimits product={product} />
              </div>
              {product.source && (
                <a
                  href={product.source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block text-xs underline"
                >
                  {product.source.title}, {product.source.checkedOn}
                </a>
              )}
              {product.note && (
                <div className="mt-1 text-xs text-muted-foreground">ℹ {product.note}</div>
              )}
            </div>
          )}
          {hasSwaps && (
            <div>
              <div className="mb-1 font-medium text-muted-foreground">
                {t("Pomysły na zamianę (nie sprawdziliśmy ich pod kątem FODMAP):")}
              </div>
              <ul className="space-y-0.5">
                {swaps?.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1 w-1 flex-shrink-0 rounded-full bg-primary" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-1.5 text-xs text-warning-foreground">
                {" "}
                {t("Zweryfikuj proporcje z tabelami FODMAP przed u\u017Cyciem.")}
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
