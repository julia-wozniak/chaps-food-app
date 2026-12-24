import { RISK_META, type RiskLevel } from "@/lib/fodmap-risk";
import { useLanguage } from "@/lib/language";
import { cn } from "@/lib/utils";

/** Each level has its own shape, so it stays readable without colour vision. */
export function FodmapShape({ level, className }: { level: RiskLevel; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", RISK_META[level].text, className)}
    >
      {level === "green" && <circle cx="8" cy="8" r="7" fill="currentColor" />}
      {level === "orange" && (
        <>
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
        </>
      )}
      {level === "red" && (
        <path
          d="M8 1.5 15 14H1z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {level === "unknown" && (
        <circle
          cx="8"
          cy="8"
          r="6.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="3.2 2.4"
        />
      )}
    </svg>
  );
}

/** Rating of a whole recipe. */
export function FodmapBadge({ level, className }: { level: RiskLevel; className?: string }) {
  const { t } = useLanguage();
  const meta = RISK_META[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-2 pr-2.5 text-xs font-semibold",
        meta.badge,
        className,
      )}
    >
      <FodmapShape level={level} />
      {t(meta.recipeLabel ?? meta.label)}
    </span>
  );
}
