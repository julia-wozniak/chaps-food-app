import { useLanguage } from "@/lib/language";
import type { ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import logo from "@/assets/chaps-wordmark.png.asset.json";

export function AppShell({
  title,
  children,
  right,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
  wide?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-transparent pb-28">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        {t("Przejd\u017A do tre\u015Bci")}
      </a>
      <div className={wide ? "mx-auto max-w-6xl" : "mx-auto max-w-xl"}>
        <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-5 sm:px-6">
            <div className="min-w-0">
              <img src={logo.url} alt="CHAPS" className="mb-2 h-7 w-auto" />
              <h1 className="font-editorial text-3xl leading-tight text-foreground">{t(title)}</h1>
            </div>
            {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="px-5 py-6 sm:px-6">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
