import { useLanguage } from "@/lib/language";
type PortionColor = "emerald" | "amber" | "rose";

const portionStyles: Record<PortionColor, string> = {
  emerald: "bg-success-soft text-success-foreground",
  amber: "bg-warning-soft text-warning-foreground",
  rose: "bg-danger-soft text-danger-foreground",
};

export function FodmapPortion({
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
