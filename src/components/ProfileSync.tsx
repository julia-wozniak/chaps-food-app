import { useLanguage } from "@/lib/language";
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/profile-data";
import {
  applyProfileSettings,
  getProfileSettings,
  setStoreOwner,
  subscribeStoreChanges,
} from "@/lib/app-store";
import { profileSettingsSchema } from "@/lib/profile-settings";
import { Button } from "@/components/ui/button";
import { DailyJournalSync } from "./DailyJournalSync";

class ProfileBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div role="alert" className="mx-auto max-w-lg px-5 py-3 text-sm text-destructive">
        Nie udało się wczytać ustawień konta.{" "}
        <Button variant="link" onClick={() => window.location.reload()}>
          Spróbuj ponownie
        </Button>
      </div>
    ) : (
      this.props.children
    );
  }
}

export function ProfileSync({ userId, children }: { userId: string; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <ProfileBoundary key={userId}>
      <Suspense
        fallback={
          <p className="p-5 text-sm text-muted-foreground">
            {t("Wczytywanie ustawie\u0144 konta\u2026")}
          </p>
        }
      >
        <Sync userId={userId}>{children}</Sync>
      </Suspense>
    </ProfileBoundary>
  );
}

function Sync({ userId, children }: { userId: string; children: ReactNode }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(profileQuery(userId));
  const [state, setState] = useState("");
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    setStoreOwner(userId);
    applyProfileSettings(
      profileSettingsSchema.parse({
        kcalTarget: data.kcal_target,
        mealsPerDay: data.meals_per_day,
        hydrationTarget: data.hydration_target,
        targetWeight: Number(data.target_weight),
      }),
    );
    setInitialized(true);
    let active = true;
    let previous = JSON.stringify(getProfileSettings());
    let queue = Promise.resolve();
    const unsubscribe = subscribeStoreChanges(() => {
      const settings = getProfileSettings();
      const next = JSON.stringify(settings);
      if (next === previous) return;
      previous = next;
      setState(t("Zapisywanie ustawień konta…"));
      queue = queue
        .then(async () => {
          const parsed = profileSettingsSchema.safeParse(settings);
          if (!parsed.success) {
            if (active) setState(t("Sprawdź wartości ustawień – nie zostały zapisane na koncie."));
            return;
          }
          const { error } = await supabase
            .from("profiles")
            .update({
              kcal_target: settings.kcalTarget,
              meals_per_day: settings.mealsPerDay,
              hydration_target: settings.hydrationTarget,
              target_weight: settings.targetWeight,
            })
            .eq("id", userId);
          if (!error)
            queryClient.setQueryData(profileQuery(userId).queryKey, (old: typeof data | undefined) =>
              old
                ? {
                    ...old,
                    kcal_target: settings.kcalTarget,
                    meals_per_day: settings.mealsPerDay,
                    hydration_target: settings.hydrationTarget,
                    target_weight: settings.targetWeight,
                  }
                : old,
            );
          if (active)
            setState(
              error
                ? t("Nie zapisano ustawień na koncie. Sprawdź połączenie i zapisz ponownie.")
                : t("Ustawienia zapisane na koncie."),
            );
        })
        .catch(() => {
          if (active) setState(t("Nie zapisano ustawień na koncie. Spróbuj ponownie."));
        });
    });
    return () => {
      active = false;
      unsubscribe();
      setStoreOwner(null);
    };
  }, [userId, data]);
  if (!initialized)
    return (
      <p className="p-5 text-sm text-muted-foreground">
        {t("Wczytywanie ustawie\u0144 konta\u2026")}
      </p>
    );
  return (
    <>
      {state && (
        <p role="status" className="mx-auto max-w-lg px-5 pt-3 text-xs text-muted-foreground">
          {state}
        </p>
      )}
      <DailyJournalSync userId={userId}>{children}</DailyJournalSync>
    </>
  );
}
