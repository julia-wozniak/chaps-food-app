import { FodmapShape } from "@/components/FodmapBadge";
import type { FodmapProduct } from "@/lib/fodmap-data";
import { RISK_META, type RiskLevel } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";

function Portion({ level, label, value }: { level: RiskLevel; label: string; value?: string }) {
  const { t } = useLanguage();
  return (
    <div
      className={`min-w-0 rounded-md p-2 text-center ${RISK_META[level].badge} ${value ? "" : "opacity-60"}`}
    >
      <div className="flex items-center justify-center gap-1 text-xs font-medium">
        <FodmapShape level={level} className="size-3" />
        {t(label)}
      </div>
      <div className="mt-0.5 break-words text-xs font-semibold tabular-nums">{value ?? "–"}</div>
    </div>
  );
}

/** Portion limits of a product that has a source. */
export function FodmapLimits({ product }: { product: FodmapProduct }) {
  if (!product.limits) return null;
  const { lowUpTo, moderateUpTo = lowUpTo } = product.limits;
  return (
    <>
      <Portion level="green" label="Niskie" value={lowUpTo > 0 ? `≤ ${lowUpTo} g` : undefined} />
      <Portion
        level="orange"
        label="Umiarkowane"
        value={moderateUpTo > lowUpTo ? `≤ ${moderateUpTo} g` : undefined}
      />
      <Portion level="red" label="Wysokie" value={`> ${moderateUpTo} g`} />
    </>
  );
}
