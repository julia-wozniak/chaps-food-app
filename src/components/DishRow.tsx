import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { DishPhoto } from "@/components/DishPhoto";
import type { CookbookEntry } from "@/lib/cookbook";
import { MEAL_LABELS, type MealCategory } from "@/lib/diet-data";
import { useLanguage } from "@/lib/language";

/** "Obiad · 20 min · 543 kcal", with only the facts the recipe gives. */
export function DishLine({
  entry: { recipe, meal },
  meal: planned = meal ?? undefined,
}: {
  entry: CookbookEntry;
  /** The meal it's planned for, when it differs from the recipe's own. */
  meal?: MealCategory;
}) {
  const { t } = useLanguage();
  const facts = [
    planned && t(MEAL_LABELS[planned]),
    recipe.time && `${recipe.time}\u00a0min`,
    recipe.macros.kcal > 0 && `${recipe.macros.kcal}\u00a0kcal`,
  ].filter(Boolean);
  return <span className="block text-sm">{facts.join(" · ")}</span>;
}

/** A dish in a list: small photo, name and one optional button. The name opens the recipe. */
export function DishRow({
  entry,
  search,
  note,
  action,
  done = false,
}: {
  entry: CookbookEntry;
  search?: { date: string; posilek: MealCategory };
  note: ReactNode;
  action?: ReactNode;
  done?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 py-2.5">
      <Link
        to="/przepis/$id"
        params={{ id: entry.recipe.id }}
        search={search ?? {}}
        className="flex min-w-0 flex-1 items-center gap-3.5 rounded-lg"
      >
        <DishPhoto entry={entry} className="size-18 shrink-0 rounded-lg" />
        <span className="min-w-0">
          <span className="block text-muted-foreground">{note}</span>
          <span className={`block font-semibold leading-snug ${done ? "text-muted-foreground" : ""}`}>
            {entry.recipe.name}
          </span>
        </span>
      </Link>
      {action}
    </div>
  );
}
