import { useLanguage } from "@/lib/language";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { actions, useHydrated, useStore } from "@/lib/app-store";

export const Route = createFileRoute("/postepy")({
  head: () => ({
    meta: [
      { title: "CHAPS — Postępy — waga i aktywność" },
      {
        name: "description",
        content: "Zapisuj pomiary wagi i śledź postępy względem swojego celu.",
      },
      { property: "og:title", content: "CHAPS — Postępy — waga i aktywność" },
      {
        property: "og:description",
        content: "Zapisuj pomiary wagi i śledź postępy względem swojego celu.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProgressPage,
});

function ProgressPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  return <AppShell title={t("Postępy")}>{hydrated && <Content />}</AppShell>;
}

function Content() {
  const { t } = useLanguage();
  const history = useStore((s) => s.weightHistory);
  const target = useStore((s) => s.targetWeight);
  const [kg, setKg] = useState("");
  const [tgt, setTgt] = useState(String(target));

  const current = history[history.length - 1]?.kg;
  const first = history[0]?.kg;
  const lost = first && current ? first - current : 0;
  const remaining = current ? Math.max(0, current - target) : 0;
  const totalToLose = first ? Math.max(0.1, first - target) : 1;
  const pct = Math.min(100, (lost / totalToLose) * 100);

  const max = Math.max(...history.map((h) => h.kg), current ?? 70, target);
  const min = Math.min(...history.map((h) => h.kg), current ?? 60, target);
  const range = Math.max(1, max - min);

  return (
    <div className="space-y-5">
      <div className="border-b border-border py-5">
        <h2 className="text-sm font-semibold uppercase tracking-normal text-muted-foreground">
          {t("Cel wagowy")}
        </h2>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-3xl font-semibold">
            {current ?? "—"} <span className="text-sm text-muted-foreground">kg</span>
          </span>
          <span className="text-xs text-muted-foreground">
            {t("\u2192 cel")} {target} kg
          </span>
        </div>
        <Progress aria-label={t("Postęp do celu wagowego")} value={pct} className="mt-3 h-2" />
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>
            {t("Zrzucone:")} {lost.toFixed(1)} kg
          </span>
          <span>
            {t("Do celu:")} {remaining.toFixed(1)} kg
          </span>
        </div>
      </div>

      <div className="border-b border-border py-5">
        <h2 className="mb-3 text-sm font-semibold">{t("Dodaj pomiar wagi")}</h2>
        <div className="flex gap-2">
          <Input
            aria-label={t("Nowy pomiar wagi (kg)")}
            type="number"
            step="0.1"
            placeholder={t("Waga w kg")}
            value={kg}
            onChange={(e) => setKg(e.target.value)}
          />
          <Button
            onClick={() => {
              if (kg) {
                actions.addWeight(Number(kg));
                setKg("");
              }
            }}
          >
            {t("Dodaj")}
          </Button>
        </div>
      </div>

      <div className="border-b border-border py-5">
        <h2 className="mb-3 text-sm font-semibold">{t("Historia wagi")}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("Brak pomiar\xF3w. Dodaj pierwszy pomiar powy\u017Cej.")}
          </p>
        ) : (
          <div className="flex h-32 items-end gap-1">
            {history.map((h, i) => {
              const height = ((h.kg - min) / range) * 100;
              return (
                <div key={i} className="group flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-primary transition-all group-hover:bg-primary/80"
                    style={{ height: `${Math.max(8, height)}%` }}
                    title={`${h.date}: ${h.kg} kg`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-b border-border py-5">
        <h2 className="mb-2 text-sm font-semibold">{t("Cel wagowy (kg)")}</h2>
        <div className="flex gap-2">
          <Input
            aria-label={t("Cel wagowy (kg)")}
            type="number"
            step="0.1"
            value={tgt}
            onChange={(e) => setTgt(e.target.value)}
          />
          <Button variant="outline" onClick={() => actions.setTargetWeight(Number(tgt))}>
            {t("Zapisz")}
          </Button>
        </div>
      </div>
    </div>
  );
}
