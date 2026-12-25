import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { todayISO } from "@/lib/app-store";
import { useLanguage } from "@/lib/language";
import { dayAndMonth, fullDate, weekdayShort } from "@/lib/week-days";
import { cn } from "@/lib/utils";

/** "28 gru – 3 sty" with arrows to the previous and the next week. */
export function WeekNav({ days, onMove }: { days: string[]; onMove: (weeks: 1 | -1) => void }) {
  const { t, locale } = useLanguage();
  return (
    <div className="-mr-2 flex items-center">
      <Button variant="ghost" size="icon" aria-label={t("Poprzedni tydzień")} onClick={() => onMove(-1)}>
        <ChevronLeft aria-hidden />
      </Button>
      <span className="text-sm font-semibold" aria-live="polite">
        {dayAndMonth(days[0], locale)} – {dayAndMonth(days[6], locale)}
      </span>
      <Button variant="ghost" size="icon" aria-label={t("Następny tydzień")} onClick={() => onMove(1)}>
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

/** Seven days of a week to tap. One or many can be selected. */
export function DayPicker({
  days,
  selected,
  onPick,
  label,
  className,
}: {
  days: string[];
  selected: string[];
  onPick: (date: string) => void;
  label: string;
  className?: string;
}) {
  const { t, locale } = useLanguage();
  const today = todayISO();
  return (
    <div role="group" aria-label={label} className={cn("grid grid-cols-7 gap-1", className)}>
      {days.map((date) => {
        const on = selected.includes(date);
        return (
          <Button
            key={date}
            variant="ghost"
            aria-pressed={on}
            aria-label={`${fullDate(date, locale)}${date === today ? `, ${t("dziś")}` : ""}`}
            onClick={() => onPick(date)}
            className={cn(
              "h-15 min-w-0 flex-col gap-0 px-0 py-1.5 font-normal",
              on ? "bg-primary text-primary-foreground" : "bg-card",
            )}
          >
            <span className="text-xs">{weekdayShort(date, locale)}</span>
            <span className="text-lg font-semibold leading-tight">{Number(date.slice(8))}</span>
            <span
              aria-hidden
              className={cn("size-1 rounded-full", date === today && (on ? "bg-primary-foreground" : "bg-primary"))}
            />
          </Button>
        );
      })}
    </div>
  );
}
