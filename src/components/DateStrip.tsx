import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shiftDate } from "@/lib/app-store";
import { useLanguage } from "@/lib/language";

export function DateStrip({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const { t, locale } = useLanguage();
  const days = useMemo(() => {
    const arr: string[] = [];
    for (let i = -3; i <= 3; i++) arr.push(shiftDate(date, i));
    return arr;
  }, [date]);
  const fmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <div className="mb-5 grid grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("Poprzedni dzień")}
        title={t("Poprzedni dzień")}
        onClick={() => setDate(shiftDate(date, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div className="grid min-w-0 grid-cols-7 gap-1 overflow-x-auto">
        {days.map((d) => {
          const active = d === date;
          const parts = fmt.formatToParts(new Date(d));
          const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
          const day = parts.find((p) => p.type === "day")?.value ?? "";
          return (
            <Button
              variant="ghost"
              key={d}
              onClick={() => setDate(d)}
              aria-pressed={active}
              aria-label={new Intl.DateTimeFormat(fmt.resolvedOptions().locale, {
                dateStyle: "full",
                timeZone: "UTC",
              }).format(new Date(d))}
              className={`flex min-w-0 flex-col items-center gap-0 rounded-lg px-0 py-2 text-xs transition-colors ${active ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-accent"}`}
            >
              <span>{weekday.slice(0, 2)}</span>
              <span className="text-base font-semibold">{day}</span>
            </Button>
          );
        })}
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("Następny dzień")}
        title={t("Następny dzień")}
        onClick={() => setDate(shiftDate(date, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
