import { FodmapShape } from "@/components/FodmapBadge";
import type { RiskLevel } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";

const LEVELS: { level: RiskLevel; name: string; text: string }[] = [
  { level: "green", name: "Niskie", text: "Mieści się w porcji o niskiej zawartości FODMAP." },
  {
    level: "orange",
    name: "Umiarkowane",
    text: "Trzymaj się podanej porcji, większa może wywołać objawy.",
  },
  { level: "red", name: "Wysokie", text: "Dużo FODMAP w tej porcji." },
  {
    level: "unknown",
    name: "Nie mamy danych",
    text: "Nie mamy sprawdzonego źródła. To nie znaczy, że produkt jest bezpieczny.",
  },
];

export function FodmapLegend() {
  const { t } = useLanguage();
  return (
    <section className="rounded-lg border border-border bg-card p-4 text-sm">
      <h2 className="mb-2 text-base">{t("Legenda FODMAP")}</h2>
      <ul className="space-y-1.5">
        {LEVELS.map(({ level, name, text }) => (
          <li key={level} className="flex items-start gap-2">
            <FodmapShape level={level} className="mt-1" />
            <span className="text-muted-foreground">
              <span className="font-semibold text-foreground">{t(name)}</span> – {t(text)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
