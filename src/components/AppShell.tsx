import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { Logo } from "@/components/Brand";
import { MainNav } from "@/components/MainNav";
import { useLanguage } from "@/lib/language";

export function AppShell({
  title,
  children,
  right,
  wide = false,
}: {
  /** Leave out when the page has its own h1, e.g. under a photo. */
  title?: string;
  children: ReactNode;
  right?: ReactNode;
  wide?: boolean;
}) {
  const { t } = useLanguage();
  const width = wide ? "mx-auto max-w-6xl" : "mx-auto max-w-xl";
  return (
    <div className="min-h-screen pb-28 lg:pb-12 lg:pl-56">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        {t("Przejdź do treści")}
      </a>
      <header className="sticky top-0 z-40 bg-background">
        <div className={`${width} flex items-center justify-between px-5 py-2.5 sm:px-6`}>
          <Link to="/" aria-label={t("CHAPS, przejdź do Dziś")} className="flex min-h-11 items-center lg:invisible">
            <Logo className="h-6 w-auto text-brand" />
          </Link>
          <Link
            to="/profil"
            aria-label={t("Profil")}
            title={t("Profil")}
            className="grid size-11 place-items-center"
          >
            <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
              <UserRound className="size-5" aria-hidden />
            </span>
          </Link>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={`${width} px-5 pb-6 pt-1 outline-none sm:px-6`}>
        {title && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[1.75rem] leading-tight">{t(title)}</h1>
            {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
          </div>
        )}
        {children}
      </main>
      <MainNav />
    </div>
  );
}
