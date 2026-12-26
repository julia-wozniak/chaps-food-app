import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, CalendarDays, Home, ShoppingBag } from "lucide-react";
import { Logo } from "@/components/Brand";
import { useLanguage } from "@/lib/language";

const items = [
  { to: "/", label: "Dziś", icon: Home, also: [] },
  { to: "/tydzien", label: "Plan", icon: CalendarDays, also: [] },
  {
    to: "/posilki",
    label: "Przepisy",
    icon: BookOpen,
    also: ["/przepis", "/fodmap", "/import", "/zdjecia"],
  },
  { to: "/zakupy", label: "Zakupy", icon: ShoppingBag, also: [] },
] as const;

/** Four tabs at the bottom of a phone, a side rail from 1024 px. */
export function MainNav() {
  const { t } = useLanguage();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav
      aria-label={t("Nawigacja główna")}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-56 lg:border-r lg:border-t-0 lg:px-3 lg:py-6"
    >
      <Logo className="mb-8 ml-3 hidden h-8 w-auto text-brand lg:block" />
      <div className="mx-auto grid max-w-xl grid-cols-4 px-1.5 lg:grid-cols-1 lg:gap-1 lg:px-0">
        {items.map(({ to, label, icon: Icon, also }) => {
          const active = pathname === to || also.some((path) => pathname.startsWith(path));
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-xs transition-colors lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${
                active
                  ? "font-bold text-primary lg:bg-secondary"
                  : "font-semibold text-muted-foreground hover:text-foreground lg:hover:bg-accent"
              }`}
            >
              <span
                className={`grid h-7 w-13 place-items-center rounded-full lg:h-auto lg:w-auto ${active ? "bg-secondary lg:bg-transparent" : ""}`}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              {t(label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
