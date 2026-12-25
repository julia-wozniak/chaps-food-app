import { useState } from "react";
import type { CookbookEntry } from "@/lib/cookbook";
import type { MealCategory } from "@/lib/diet-data";
import { useLanguage } from "@/lib/language";
import type { ImportedRow } from "@/lib/meal-entry";
import { RECIPE_IMAGES } from "@/lib/meal-media";
import { useRecipePhotos, useRecipePhotoUrl } from "@/lib/recipe-photo-query";
import { cn } from "@/lib/utils";

/** Behind an empty plate, so a shelf of dishes without photos isn't one repeated picture. */
const PLATE_BACKGROUND: Record<MealCategory, string> = {
  sniadanie: "bg-highlight-soft",
  "ii-sniadanie": "bg-secondary",
  obiad: "bg-muted",
  podwieczorek: "bg-secondary",
  kolacja: "bg-border",
};

/**
 * The dish's own photo. Without one it shows an empty plate, never a photo of another dish.
 * With `credit` the photo carries a label, because it only illustrates the recipe.
 */
export function DishPhoto({
  entry,
  className,
  credit = false,
  eager = false,
}: {
  entry: CookbookEntry;
  className?: string;
  credit?: boolean;
  eager?: boolean;
}) {
  const builtIn = RECIPE_IMAGES[entry.recipe.id];
  return (
    <div className={cn("relative overflow-hidden", PLATE_BACKGROUND[entry.meal ?? "obiad"], className)}>
      {entry.row ? (
        <OwnPhoto row={entry.row} credit={credit} />
      ) : builtIn ? (
        <Picture
          src={builtIn}
          name={entry.recipe.name}
          credit={credit && "Zdjęcie poglądowe"}
          eager={eager}
        />
      ) : (
        <Plate />
      )}
    </div>
  );
}

function OwnPhoto({ row, credit }: { row: ImportedRow; credit: boolean }) {
  const { accepted } = useRecipePhotos(row.import_id, row.recipe);
  const { data: src } = useRecipePhotoUrl(accepted);
  return src ? (
    <Picture src={src} name={row.recipe.name} credit={credit && "Ilustracja AI"} eager />
  ) : (
    <Plate />
  );
}

function Picture({
  src,
  name,
  credit,
  eager,
}: {
  src: string;
  name: string;
  credit: string | false;
  eager: boolean;
}) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState<string>();
  if (failed === src) return <Plate />;
  return (
    <>
      <img
        src={src}
        alt={name}
        loading={eager ? "eager" : "lazy"}
        onError={() => setFailed(src)}
        className="absolute inset-0 h-full w-full object-cover"
      />
      {credit && (
        <span className="absolute bottom-2 right-2 rounded-full bg-background px-2.5 py-1 text-xs">
          {t(credit)}
        </span>
      )}
    </>
  );
}

function Plate() {
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      className="absolute inset-0 m-auto !h-4/5 max-h-60 !w-4/5"
    >
      <circle cx="80" cy="80" r="50" fill="var(--card)" stroke="var(--highlight)" strokeWidth="2.5" />
      <circle cx="80" cy="80" r="34" fill="none" stroke="var(--border)" strokeWidth="2.5" />
      <g fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round">
        <path d="M14 42v18a8 8 0 0 0 16 0V42M22 42v78" />
        <path d="M140 120V42c-9 6-12 20-12 34h12" strokeLinejoin="round" />
        <path d="M66 94c8-6 16-16 26-30" strokeWidth="3.5" />
      </g>
      <path
        d="M74 86c-10 0-15-5-16-13 9-1 15 4 16 13zM82 77c-3-10 1-17 9-20 4 9 0 17-9 20zM79 88c4-8 11-11 19-8-3 8-11 11-19 8z"
        fill="var(--primary)"
      />
    </svg>
  );
}
