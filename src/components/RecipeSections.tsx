import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/lib/language";

const sections = [
  { to: "/posilki", label: "Na dziś i z PDF" },
  { to: "/odkrywaj", label: "Katalog" },
  { to: "/fodmap", label: "Produkty" },
] as const;

/** Links between the screens that share the Przepisy tab. */
export function RecipeSections() {
  const { t } = useLanguage();
  return (
    <nav aria-label={t("Sekcje przepisów")} className="mb-5 flex flex-wrap gap-2">
      {sections.map(({ to, label }) => (
        <Link
          key={to}
          to={to}
          activeProps={{ className: "border-primary bg-primary text-primary-foreground" }}
          inactiveProps={{ className: "border-border bg-card hover:bg-accent" }}
          className="flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors"
        >
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
