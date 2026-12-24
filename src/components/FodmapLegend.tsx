import { useLanguage } from "@/lib/language";
import { Info } from "lucide-react";

export function FodmapLegend({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
      <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-primary">
        <Info className="h-3.5 w-3.5" /> {t("Legenda FODMAP")}
      </div>
      <ul className="space-y-1 text-muted-foreground">
        <li className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-success text-xs">
            🟢
          </span>
          <span>
            <span className="font-medium text-success-foreground">{t("Niskie")}</span>{" "}
            {t("\u2014 bezpieczna porcja, dobrze tolerowana na fazie eliminacji.")}
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-warning text-xs">
            🟡
          </span>
          <span>
            <span className="font-medium text-warning-foreground">{t("Umiarkowane")}</span>{" "}
            {t(
              "\u2014 umiarkowany: trzymaj si\u0119 limitu, wi\u0119ksza porcja mo\u017Ce wywo\u0142a\u0107 objawy.",
            )}
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-danger text-xs">
            🔴
          </span>
          <span>
            <span className="font-medium text-danger-foreground">{t("Wysokie")}</span>{" "}
            {t("\u2014 wysoki FODMAP, unikaj w fazie eliminacji.")}
          </span>
        </li>
        {!compact && (
          <li className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-muted text-xs">
              ⚪
            </span>
            <span>
              <span className="font-medium">{t("Nie mamy danych")}</span>{" "}
              {t("– nie mamy sprawdzonego źródła. To nie znaczy, że produkt jest bezpieczny.")}
            </span>
          </li>
        )}
      </ul>
    </div>
  );
}
