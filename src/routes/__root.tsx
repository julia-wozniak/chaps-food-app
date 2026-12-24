import { LanguageProvider } from "@/lib/language";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { ReminderProvider } from "@/components/Reminders";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthStateContext } from "@/lib/auth-state";
import { ProfileSync } from "@/components/ProfileSync";
import { setStoreOwner } from "@/lib/app-store";

import appCss from "../styles.css?url";
import { applyTheme } from "../lib/theme";

function NotFoundComponent() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("Nie znaleziono strony")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          {t("Ta strona nie istnieje lub zosta\u0142a przeniesiona.")}
        </p>
        <div className="mt-6">
          <Button asChild>
            <Link to="/">{t("Wr\xF3\u0107 do Dzi\u015B")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const { t } = useLanguage();
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-normal text-foreground">
          {" "}
          {t("Nie uda\u0142o si\u0119 otworzy\u0107 strony")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          {t("Wyst\u0105pi\u0142 problem. Spr\xF3buj ponownie lub wr\xF3\u0107 do planu dnia.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            {" "}
            {t("Spr\xF3buj ponownie")}
          </Button>
          <Button asChild variant="outline">
            <a href="/">{t("Wr\xF3\u0107 do Dzi\u015B")}</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "CHAPS — Twój jadłospis Low FODMAP" },
      {
        name: "description",
        content: "Twój plan posiłków, osobiste cele kalorii, nawodnienie i notatki.",
      },
      { property: "og:title", content: "CHAPS — Twój jadłospis Low FODMAP" },
      {
        property: "og:description",
        content: "Twój plan posiłków, osobiste cele kalorii, nawodnienie i notatki.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "CHAPS — Twój jadłospis Low FODMAP" },
      {
        name: "twitter:description",
        content: "Twój plan posiłków, osobiste cele kalorii, nawodnienie i notatki.",
      },
    ],

    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Figtree:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const [auth, setAuth] = useState<{ userId: string | null; ready: boolean }>({
    userId: null,
    ready: false,
  });

  useEffect(() => {
    let active = true;
    let changed = false;
    // Read before the auth client clears the hash. Invited testers have no password yet.
    const invited = new URLSearchParams(window.location.hash.slice(1)).get("type") === "invite";
    void supabase.auth.getUser().then(({ data }) => {
      if (active && invited && data.user) {
        sessionStorage.setItem("chaps-recovery", "yes");
        void router.navigate({ to: "/reset-password" });
      }
      if (active && !changed) {
        setStoreOwner(data.user?.id ?? null);
        setAuth({ userId: data.user?.id ?? null, ready: true });
      }
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        changed = true;
        sessionStorage.setItem("chaps-recovery", "yes");
        setStoreOwner(session?.user.id ?? null);
        setAuth({ userId: session?.user.id ?? null, ready: true });
        return;
      }
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      changed = true;
      if (event !== "USER_UPDATED") setStoreOwner(session?.user.id ?? null);
      if (event === "SIGNED_OUT") sessionStorage.removeItem("chaps-recovery");
      setAuth({ userId: session?.user.id ?? null, ready: true });
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      else {
        void queryClient.cancelQueries();
        queryClient.clear();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, router]);

  useEffect(() => {
    applyTheme("blush-lavender");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <AuthStateContext.Provider value={auth}>
          <ReminderProvider>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            {auth.ready && auth.userId ? (
              <ProfileSync key={auth.userId} userId={auth.userId}>
                <Outlet />
              </ProfileSync>
            ) : (
              <Outlet />
            )}
          </ReminderProvider>
        </AuthStateContext.Provider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
