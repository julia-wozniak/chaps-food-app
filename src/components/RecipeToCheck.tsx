import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/lib/language";
import { stepText } from "@/lib/portions";
import type { ImportedRecipe } from "@/lib/recipe-import-schema";

/** One recipe as the AI read it: text to compare with the PDF, and a form only when asked for. */
export function RecipeToCheck({
  recipe,
  open,
  editing,
  locked,
  pageButton,
  onToggle,
  onEdit,
  onDone,
  onRemove,
}: {
  recipe: ImportedRecipe;
  open: boolean;
  editing: boolean;
  locked: boolean;
  pageButton: ReactNode;
  onToggle: () => void;
  onEdit: () => void;
  /** With the corrected recipe, or without one when the person cancels. */
  onDone: (recipe?: ImportedRecipe) => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const item = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (editing) item.current?.scrollIntoView({ block: "start" });
  }, [editing]);
  return (
    <li ref={item} className="scroll-mt-20">
      <h4 className="font-sans text-base">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 py-3 text-left"
        >
          <span className="min-w-0">
            <span className="block break-words font-semibold">{recipe.name}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {[recipe.day, recipe.meal, `${t("str.")} ${recipe.pages.join(", ")}`]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={`size-5 shrink-0 text-primary transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h4>
      {open &&
        (editing ? (
          <RecipeForm recipe={recipe} onDone={onDone} onRemove={onRemove} />
        ) : (
          <div className="space-y-5 pb-5">
            <Facts recipe={recipe} />
            <div>
              <h5 className="font-sans text-base font-semibold">{t("Składniki")}</h5>
              {recipe.ingredients.length ? (
                <ul className="mt-1">
                  {recipe.ingredients.map((ingredient, i) => (
                    <li key={i} className="flex justify-between gap-4 py-1">
                      <span className="min-w-0 break-words">{ingredient.name}</span>
                      <span className="max-w-[50%] text-right font-semibold">
                        {ingredient.amount || <Missing />}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Missing />
              )}
            </div>
            <div>
              <h5 className="font-sans text-base font-semibold">{t("Przygotowanie")}</h5>
              {recipe.steps.length ? (
                <ol className="mt-1 list-decimal space-y-2 pl-5">
                  {recipe.steps.map((step, i) => (
                    <li key={i} className="whitespace-pre-line">
                      {stepText(step, i)}
                    </li>
                  ))}
                </ol>
              ) : (
                <Missing />
              )}
            </div>
            {recipe.notes && (
              <div>
                <h5 className="font-sans text-base font-semibold">{t("Pozostałe informacje z PDF")}</h5>
                <p className="mt-1 whitespace-pre-line text-sm">{recipe.notes}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {pageButton}
              <Button size="sm" variant="outline" disabled={locked} onClick={onEdit}>
                <Pencil aria-hidden /> {t("Popraw")}
              </Button>
            </div>
          </div>
        ))}
    </li>
  );
}

function Missing() {
  const { t } = useLanguage();
  return <span className="text-sm font-normal text-muted-foreground">{t("brak w PDF")}</span>;
}

const FACTS = [
  ["meal", "Posiłek"],
  ["day", "Dzień"],
  ["servings", "Liczba porcji"],
] as const;

/** Older imports never asked for these, so they show nothing instead of claiming the PDF is silent. */
function Facts({ recipe }: { recipe: ImportedRecipe }) {
  const { t } = useLanguage();
  if (FACTS.every(([key]) => recipe[key] === undefined)) return null;
  return (
    <dl className="grid grid-cols-3 gap-3">
      {FACTS.map(([key, label]) => (
        <div key={key}>
          <dt className="text-sm text-muted-foreground">{t(label)}</dt>
          <dd className="break-words font-semibold">{recipe[key] || <Missing />}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecipeForm({
  recipe,
  onDone,
  onRemove,
}: {
  recipe: ImportedRecipe;
  onDone: (recipe?: ImportedRecipe) => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState(recipe);
  const set = (patch: Partial<ImportedRecipe>) => setDraft((current) => ({ ...current, ...patch }));
  const setIngredient = (index: number, patch: Partial<ImportedRecipe["ingredients"][number]>) =>
    set({ ingredients: draft.ingredients.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  return (
    <form
      className="space-y-5 pb-5"
      onSubmit={(e) => {
        e.preventDefault();
        onDone({
          ...draft,
          ingredients: draft.ingredients.filter((item) => item.name.trim() || item.amount.trim()),
          steps: draft.steps.filter((step) => step.trim()),
        });
      }}
    >
      <label className="block space-y-1 text-sm font-semibold">
        {t("Nazwa przepisu")}
        <Input required autoFocus value={draft.name} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        {FACTS.map(([key, label]) => (
          <label key={key} className="block space-y-1 text-sm font-semibold">
            {t(label)}
            <Input
              value={draft[key] ?? ""}
              placeholder={t("brak w PDF")}
              onChange={(e) => set({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold">{t("Składniki")}</legend>
        {draft.ingredients.map((ingredient, i) => (
          <div key={i} className="flex items-start gap-1">
            <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[3fr_2fr]">
              <Input
                aria-label={`${t("Składnik")} ${i + 1}`}
                value={ingredient.name}
                onChange={(e) => setIngredient(i, { name: e.target.value })}
              />
              <Input
                aria-label={`${t("Ilość składnika")} ${i + 1}`}
                value={ingredient.amount}
                placeholder={t("brak w PDF")}
                onChange={(e) => setIngredient(i, { amount: e.target.value })}
              />
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`${t("Usuń składnik")} ${i + 1}`}
              onClick={() => set({ ingredients: draft.ingredients.filter((_, j) => j !== i) })}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => set({ ingredients: [...draft.ingredients, { name: "", amount: "" }] })}
        >
          {t("Dodaj składnik")}
        </Button>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="mb-1 text-sm font-semibold">{t("Przygotowanie")}</legend>
        {draft.steps.map((step, i) => (
          <Textarea
            key={i}
            aria-label={`${t("Krok")} ${i + 1}`}
            value={step}
            onChange={(e) => set({ steps: draft.steps.map((old, j) => (j === i ? e.target.value : old)) })}
          />
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => set({ steps: [...draft.steps, ""] })}>
          {t("Dodaj krok")}
        </Button>
      </fieldset>
      <label className="block space-y-1 text-sm font-semibold">
        {t("Pozostałe informacje z PDF")}
        <Textarea value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" onClick={() => onDone()}>
          {t("Anuluj")}
        </Button>
        <Button type="submit">{t("Gotowe")}</Button>
      </div>
      <Button type="button" size="sm" variant="ghost" className="-ml-3 text-destructive" onClick={onRemove}>
        <Trash2 aria-hidden /> {t("Usuń przepis")}
      </Button>
    </form>
  );
}
