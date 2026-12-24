import { useLanguage } from "@/lib/language";
import { useState, type ReactNode } from "react";
import { ChevronDown, Clock, Flame, Star, Repeat, ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Recipe, MealCategory } from "@/lib/diet-data";
import { MEAL_LABELS, MEAL_ORDER, RECIPES, sourceFor } from "@/lib/diet-data";
import { importedRowToRecipe, type ImportedRow } from "@/lib/meal-entry";
import { actions, useStore } from "@/lib/app-store";
import { recipeImage, INGREDIENT_SWAPS } from "@/lib/meal-media";
import { ingredientRisk, recipeRisk, RISK_META } from "@/lib/fodmap-risk";
import { FodmapLimits } from "@/components/FodmapPortion";

export function RecipeCard({
  recipe,
  category,
  date,
  eaten,
  showSwap = true,
  photo,
  importedRows = [],
  onToggleEaten,
}: {
  recipe: Recipe;
  category: MealCategory;
  date: string;
  eaten?: boolean;
  showSwap?: boolean;
  photo?: ReactNode;
  importedRows?: ImportedRow[];
  onToggleEaten?: () => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const favorites = useStore((s) => s.favorites);
  const isFav = favorites.includes(recipe.id);
  const image = photo ? "" : recipeImage(recipe.id, category);
  const risk = recipeRisk(recipe);
  const riskMeta = RISK_META[risk];
  const hasMacros =
    recipe.macros.protein > 0 || recipe.macros.fat > 0 || recipe.macros.carbs > 0;

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-card shadow-sm transition-all ${eaten ? "border-primary" : "border-border"}`}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
        {photo ?? (
          <img
            src={image}
            alt={recipe.name}
            loading="lazy"
            width={1024}
            height={576}
            className="h-full w-full object-cover"
          />
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={() => actions.toggleFavorite(recipe.id)}
          className="absolute right-2 top-2 rounded-full bg-background/95 text-muted-foreground backdrop-blur hover:text-primary"
          aria-label={isFav ? t("Usuń z ulubionych") : t("Dodaj do ulubionych")}
          title={isFav ? t("Usuń z ulubionych") : t("Dodaj do ulubionych")}
          aria-pressed={isFav}
        >
          <Star className={`h-4 w-4 ${isFav ? "fill-primary text-primary" : ""}`} />
        </Button>
        <div className="absolute left-2 top-2 rounded-full bg-background/85 px-2 py-0.5 text-xs font-semibold uppercase tracking-normal text-primary backdrop-blur">
          {t(MEAL_LABELS[category])}
        </div>
        <div
          className={`absolute bottom-2 left-2 rounded-full border px-2 py-0.5 text-xs font-semibold backdrop-blur ${riskMeta.badge}`}
        >
          {riskMeta.emoji} {t(riskMeta.recipeLabel ?? riskMeta.label)}
        </div>
      </div>

      <div className="p-4">
        <h3 className="text-base font-semibold leading-snug text-foreground">{recipe.name}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {recipe.macros.kcal > 0 && (
            <span className="flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" />
              {recipe.macros.kcal} kcal
            </span>
          )}
          {recipe.time && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {recipe.time} min
            </span>
          )}
        </div>
        {hasMacros && (
          <div className="mt-2 flex gap-2 text-xs">
            <MacroPill label="B" value={recipe.macros.protein} />
            <MacroPill label="T" value={recipe.macros.fat} />
            <MacroPill label="W" value={recipe.macros.carbs} />
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={eaten ? "secondary" : "default"}
            aria-pressed={Boolean(eaten)}
            onClick={() => (onToggleEaten ? onToggleEaten() : actions.toggleEaten(date, category))}
            className="flex-1"
          >
            {eaten ? t("✓ Zjedzony · Cofnij") : t("Oznacz jako zjedzony")}
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <ChevronDown className="h-4 w-4" /> {t("Przepis")}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{recipe.name}</DialogTitle>
              </DialogHeader>
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg">
                {photo ?? (
                  <img
                    src={image}
                    alt={recipe.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="mt-2 space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  {recipe.macros.kcal > 0 && <MacroPill label="kcal" value={recipe.macros.kcal} />}
                  {hasMacros && (
                    <>
                      <MacroPill label="B" value={recipe.macros.protein} />
                      <MacroPill label="T" value={recipe.macros.fat} />
                      <MacroPill label="W" value={recipe.macros.carbs} />
                    </>
                  )}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${riskMeta.badge}`}
                  >
                    {riskMeta.emoji} {t(riskMeta.recipeLabel ?? riskMeta.label)}
                  </span>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-sm font-semibold">{t("Sk\u0142adniki")}</h4>
                  </div>
                  <ul className="space-y-1 text-sm">
                    {recipe.ingredients.map((i, idx) => (
                      <IngredientRow key={idx} name={i.name} amount={i.amount} />
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-semibold">{t("Przygotowanie")}</h4>
                  <ol className="space-y-2 text-sm">
                    {recipe.steps.map((s, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                          {idx + 1}
                        </span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          {showSwap && (
            <SwapButton
              category={category}
              date={date}
              currentId={recipe.id}
              importedRows={importedRows}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function IngredientRow({ name, amount }: { name: string; amount: string }) {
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
          <span
            className={`h-2 w-2 flex-shrink-0 rounded-full ${meta.dot}`}
            title={t(meta.label)}
          />
          {hasSwaps && <ArrowLeftRight className="h-3 w-3 flex-shrink-0 text-primary" />}
          <span>{name}</span>
        </span>
        <span className="whitespace-nowrap text-muted-foreground">{amount}</span>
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

function MacroPill({ label, value }: { label: string; value: number }) {
  const { t } = useLanguage();
  return (
    <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">
      <span className="font-semibold">{t(label)}</span> {value}
      {label === "kcal" ? "" : " g"}
    </span>
  );
}

function SwapButton({
  category,
  date,
  currentId,
  importedRows = [],
}: {
  category: MealCategory;
  date: string;
  currentId: string;
  importedRows?: ImportedRow[];
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [sourceCat, setSourceCat] = useState<MealCategory | "all" | "imported">(
    sourceFor(category),
  );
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
        if (o) setSourceCat(sourceFor(category));
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label={t("Zamień posiłek")}
          title={t("Zamień posiłek")}
        >
          <Repeat className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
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
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-normal text-muted-foreground">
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
            const rMeta = RISK_META[recipeRisk(r)];
            return (
              <Button
                variant="ghost"
                key={r.id}
                onClick={() => {
                  actions.setSelection(date, category, r.id);
                  setOpen(false);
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
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${rMeta.badge}`}
                  >
                    {rMeta.emoji} {t(rMeta.recipeLabel ?? rMeta.label)}
                  </span>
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
                  <div className="mt-1 inline-block rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium uppercase tracking-normal text-muted-foreground">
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
