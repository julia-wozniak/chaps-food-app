import { Button } from "@/components/ui/button";

/** A row of numbers with one selected, e.g. meals per day. */
export function ChoiceRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((n) => (
        <Button
          key={n}
          variant={value === n ? "default" : "outline"}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
          className="px-0"
        >
          {n}
        </Button>
      ))}
    </div>
  );
}
