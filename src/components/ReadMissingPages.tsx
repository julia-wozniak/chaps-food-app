import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { usePdfPrice } from "@/components/PdfUpload";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";
import { useRefreshImports, type PdfImport } from "@/lib/pdf-import-query";
import { readMissingPages } from "@/lib/recipe-import.functions";

/** Says which pages were not read and why, and orders only those again. */
export function ReadMissingPages({ row }: { row: PdfImport }) {
  const { t } = useLanguage();
  const price = usePdfPrice();
  const refresh = useRefreshImports();
  const read = useServerFn(readMissingPages);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const failed = row.parts.filter((part) => part.status === "failed");
  const count = failed.reduce((sum, part) => sum + part.to - part.from + 1, 0);
  const pages = failed.map(({ from, to }) => (from === to ? from : `${from}–${to}`)).join(", ");
  const reasons = [...new Set(failed.flatMap((part) => part.error ?? []))];
  return (
    <div className="rounded-lg bg-highlight-soft p-4">
      <p className="font-semibold">
        {t("Nieodczytane strony:")} {pages}
      </p>
      {row.status !== "failed" &&
        reasons.map((reason) => (
          <p key={reason} className="text-sm">
            {t(reason)}
          </p>
        ))}
      <Button
        size="sm"
        variant="outline"
        className="mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await read({ data: { id: row.id, consent: true } });
          } catch (e) {
            setError(t(e instanceof Error ? e.message : "Nie udało się rozpocząć odczytu. Nic nie zamówiono."));
          }
          await refresh();
          setBusy(false);
        }}
      >
        {busy ? t("Zamawianie…") : `${t("Odczytaj te strony")} (${t("ok.")} ${price(count)})`}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
