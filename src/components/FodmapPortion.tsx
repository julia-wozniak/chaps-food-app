import type { FodmapProduct } from "@/lib/fodmap-data";
import { useLanguage } from "@/lib/language";
type PortionColor = "emerald" | "amber" | "rose";

const portionStyles: Record<PortionColor, string> = {
  emerald: "bg-success-soft text-success-foreground",
  amber: "bg-warning-soft text-warning-foreground",
  rose: "bg-danger-soft text-danger-foreground",
};

function FodmapPortion({
  color,
  label,
  value,
}: {
  color: PortionColor;
  label: string;
  value?: string;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={`min-w-0 rounded-md p-2 text-center ${portionStyles[color]} ${value ? "" : "opacity-60"}`}
    >
      <div className="text-xs font-medium">{t(label)}</div>
      <div className="mt-1 break-words text-xs font-semibold leading-snug">{value ?? "—"}</div>
    </div>
  );
}

/** Portion limits of a product that has a source. */
export function FodmapLimits({ product }: { product: FodmapProduct }) {
  if (!product.limits) return null;
  const { lowUpTo, moderateUpTo = lowUpTo } = product.limits;
  return (
    <>
      <FodmapPortion
        color="emerald"
        label="🟢 Niskie"
        value={lowUpTo > 0 ? `≤ ${lowUpTo} g` : undefined}
      />
      <FodmapPortion
        color="amber"
        label="🟡 Umiarkowane"
        value={moderateUpTo > lowUpTo ? `≤ ${moderateUpTo} g` : undefined}
      />
      <FodmapPortion color="rose" label="🔴 Wysokie" value={`> ${moderateUpTo} g`} />
    </>
  );
}
