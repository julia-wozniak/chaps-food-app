import { useLanguage } from "@/lib/language";
import { ReminderSettingsPanel } from "@/components/Reminders";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AccountData } from "@/components/AccountData";
import { AccountDetails } from "@/components/AccountDetails";
import { AppShell } from "@/components/AppShell";
import { ChoiceRow } from "@/components/ChoiceRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MEAL_LABELS } from "@/lib/diet-data";
import { SLOTS_BY_COUNT, actions, useHydrated, useStore } from "@/lib/app-store";

export const Route = createFileRoute("/profil")({
  head: () => ({
    meta: [
      { title: "CHAPS – Profil i ustawienia" },
      {
        name: "description",
        content:
          "Ustawienia konta, dzienny cel kalorii, liczba posiłków, nawodnienie i cel wagowy.",
      },
      { property: "og:title", content: "CHAPS – Profil i ustawienia" },
      {
        property: "og:description",
        content:
          "Ustawienia konta, dzienny cel kalorii, liczba posiłków, nawodnienie i cel wagowy.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  return <AppShell title={t("Profil")}>{hydrated && <Content />}</AppShell>;
}

function Content() {
  const { t, language, setLanguage } = useLanguage();
  const hydrationTarget = useStore((s) => s.hydrationTarget);
  const targetWeight = useStore((s) => s.targetWeight);
  const mealsPerDay = useStore((s) => s.mealsPerDay);
  const kcalTarget = useStore((s) => s.kcalTarget);
  const people = useStore((s) => s.people);
  const [k, setK] = useState(String(kcalTarget));
  const [h, setH] = useState(String(hydrationTarget));
  const [w, setW] = useState(String(targetWeight));
  useEffect(() => {
    setK(String(kcalTarget));
  }, [kcalTarget]);
  useEffect(() => {
    setH(String(hydrationTarget));
  }, [hydrationTarget]);
  useEffect(() => {
    setW(String(targetWeight));
  }, [targetWeight]);

  return (
    <div className="space-y-4">
      <AccountDetails />
      <Button asChild variant="outline" className="w-full">
        <Link to="/historia">{t("Historia dni")}</Link>
      </Button>
      <Button asChild variant="outline" className="w-full">
        <Link to="/postepy">{t("Postępy")}</Link>
      </Button>
      <ReminderSettingsPanel />
      <section className="border-b border-border py-5" aria-labelledby="language-heading">
        <h2 id="language-heading" className="mb-3 text-lg">
          {language === "en" ? "Language" : "Język aplikacji"}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={language === "pl" ? "default" : "outline"}
            aria-pressed={language === "pl"}
            onClick={() => setLanguage("pl")}
          >
            Polski
          </Button>
          <Button
            variant={language === "en" ? "default" : "outline"}
            aria-pressed={language === "en"}
            onClick={() => setLanguage("en")}
          >
            English
          </Button>
        </div>
      </section>
      <div className="border-b border-border py-5">
        <h2 className="mb-2 text-lg">{t("Dzienny cel kalorii (kcal)")}</h2>
        <div className="flex gap-2">
          <Input
            aria-label={t("Dzienny cel kalorii (kcal)")}
            type="number"
            min={800}
            max={6000}
            step={50}
            value={k}
            onChange={(e) => setK(e.target.value)}
          />
          {Number(k) !== kcalTarget && <Button
            variant="outline"
            onClick={() => {
              actions.setKcalTarget(Number(k));
              setK(String(Math.round(Math.max(800, Math.min(6000, Number(k) || kcalTarget)))));
            }}
          >
            {t("Zapisz")}
          </Button>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {t(
            "Cele bia\u0142ka, t\u0142uszczu i w\u0119glowodan\xF3w przelicz\u0105 si\u0119 proporcjonalnie.",
          )}
        </p>
      </div>

      <div className="border-b border-border py-5">
        <h2 className="text-lg">{t("Liczba posi\u0142k\xF3w w ci\u0105gu dnia")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("Dzienny plan")}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[3, 4, 5].map((n) => (
            <Button
              key={n}
              aria-pressed={mealsPerDay === n}
              aria-label={language === "en" ? `${n} meals per day` : `${n} posiłki dziennie`}
              variant={mealsPerDay === n ? "default" : "outline"}
              onClick={() => actions.setMealsPerDay(n)}
            >
              {n}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {(SLOTS_BY_COUNT[mealsPerDay] ?? SLOTS_BY_COUNT[4])
            .map((c) => t(MEAL_LABELS[c]))
            .join(" · ")}
        </p>
      </div>

      <div className="border-b border-border py-5">
        <h2 className="text-lg">{t("Dla ilu osób gotujesz?")}</h2>
        <p className="mb-3 mt-1 text-xs text-muted-foreground">
          {t("Tyle porcji pokażą przepisy i lista zakupów. Zapisane na tym urządzeniu.")}
        </p>
        <ChoiceRow
          label={t("Dla ilu osób gotujesz?")}
          options={[1, 2, 3, 4, 5, 6]}
          value={people}
          onChange={actions.setPeople}
        />
      </div>

      <div className="border-b border-border py-5">
        <h2 className="mb-2 text-lg">{t("Cel nawodnienia (ml)")}</h2>
        <div className="flex gap-2">
          <Input
            aria-label={t("Cel nawodnienia (ml)")}
            type="number"
            min={100}
            max={10000}
            value={h}
            onChange={(e) => setH(e.target.value)}
          />
          {Number(h) !== hydrationTarget && <Button
            variant="outline"
            disabled={!Number.isFinite(Number(h)) || Number(h) < 100 || Number(h) > 10000}
            onClick={() => actions.setHydrationTarget(Number(h))}
          >
            {t("Zapisz")}
          </Button>}
        </div>
      </div>

      <div className="border-b border-border py-5">
        <h2 className="mb-2 text-lg">{t("Cel wagowy (kg)")}</h2>
        <div className="flex gap-2">
          <Input
            aria-label={t("Cel wagowy (kg)")}
            type="number"
            min={20}
            max={500}
            step="0.1"
            value={w}
            onChange={(e) => setW(e.target.value)}
          />
          {Number(w) !== targetWeight && <Button
            variant="outline"
            disabled={!Number.isFinite(Number(w)) || Number(w) < 20 || Number(w) > 500}
            onClick={() => actions.setTargetWeight(Number(w))}
          >
            {t("Zapisz")}
          </Button>}
        </div>
      </div>
      <AccountData />
    </div>
  );
}
