import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** A small toggle, e.g. a filter. */
export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-pressed={on}
      onClick={onClick}
      className={`shrink-0 rounded-full border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
    >
      {children}
    </Button>
  );
}
