import { Link } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { useLanguage } from "@/lib/language";
import { useImports } from "@/lib/pdf-import-query";

/** Tells a person who came back what happened to the meal plan they left to be read. */
export function ImportNotice() {
  const { t } = useLanguage();
  const { data } = useImports();
  const reading = data?.some((row) => row.reading);
  const waiting = data?.find((row) => row.status === "review" && !row.reading);
  if (!reading && !waiting) return null;
  return (
    <p role="status" className="mb-6 flex items-center gap-2.5 rounded-lg bg-highlight-soft px-4 py-2.5">
      {!waiting && (
        <LoaderCircle
          aria-hidden
          className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
        />
      )}
      <Link
        to="/import"
        search={waiting ? { plan: waiting.id } : {}}
        className="flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        {waiting ? t("Nowe przepisy z PDF czekają na sprawdzenie") : t("AI czyta Twój jadłospis")}
      </Link>
    </p>
  );
}
