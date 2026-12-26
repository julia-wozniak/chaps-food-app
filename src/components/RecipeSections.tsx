import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/lib/language";
import { useAllRecipePhotos, usePhotoUpdates } from "@/lib/recipe-photo-query";

const sections = [
  { to: "/posilki", label: "Dania" },
  { to: "/zdjecia", label: "Zdjęcia" },
  { to: "/fodmap", label: "Produkty i FODMAP" },
] as const;

/** Links between the screens that share the Przepisy tab. */
export function RecipeSections() {
  const { t } = useLanguage();
  usePhotoUpdates();
  const { photos } = useAllRecipePhotos();
  const toCheck = photos.filter((photo) => photo.state === "waiting").length;
  // Only recipes from the person's own PDF get photos.
  const shown = sections.filter(({ to }) => to !== "/zdjecia" || photos.length > 0);
  return (
    <nav aria-label={t("Sekcje przepisów")} className="mb-5 flex flex-wrap gap-2">
      {shown.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          activeProps={{ className: "border-primary bg-primary text-primary-foreground" }}
          inactiveProps={{ className: "border-border bg-card hover:bg-accent" }}
          className="flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors"
        >
          {t(label)}
          {to === "/zdjecia" && toCheck > 0 && (
            <span className="ml-2 rounded-full bg-highlight px-2 text-foreground">
              <span className="sr-only">{t("Do oceny")}: </span>
              {toCheck}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
