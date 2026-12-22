import { useLanguage } from "@/lib/language";
import { Link, useRouterState } from "@tanstack/react-router";
import { Home, UtensilsCrossed, CalendarDays, Leaf, Compass, User } from "lucide-react";

const items = [
  { to: "/", label: "Dziś", icon: Home },
  { to: "/tydzien", label: "Tydzień", icon: CalendarDays },
  { to: "/posilki", label: "Posiłki", icon: UtensilsCrossed },
  { to: "/fodmap", label: "FODMAP", icon: Leaf },
  { to: "/odkrywaj", label: "Odkrywaj", icon: Compass },
  { to: "/profil", label: "Profil", icon: User },
] as const;

export function BottomNav() {
  const { t } = useLanguage();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label={t("Nawigacja główna")}
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-xl grid-cols-6 items-stretch">
        {items.map(({ to, label, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 py-2.5 text-[11px] sm:text-xs transition-colors ${
                active
                  ? "bg-secondary/60 text-primary before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:bg-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : ""}`} />
              <span className={active ? "font-semibold" : ""}>{t(label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
