import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { DAILY_AI_LIMITS } from "@/lib/ai-usage";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { openPdf } from "@/lib/pdf-document";
import { PDF_BUCKET, PDF_PAGE_PRICE_USD } from "@/lib/pdf-import";
import { useRefreshImports, type PdfImport } from "@/lib/pdf-import-query";
import { startPdfImport } from "@/lib/recipe-import.functions";
import { MAX_PDF_BYTES, MAX_PDF_PAGES } from "@/lib/recipe-import-schema";

export function usePdfPrice() {
  const { language } = useLanguage();
  return (pages: number) =>
    `${(pages * PDF_PAGE_PRICE_USD).toFixed(2).replace(".", language === "en" ? "." : ",")} $`;
}

/** Choosing a PDF, seeing the price, agreeing and ordering. Nothing leaves the device before that. */
export function PdfUpload({ imports }: { imports: PdfImport[] }) {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const navigate = useNavigate();
  const price = usePdfPrice();
  const refresh = useRefreshImports();
  const start = useServerFn(startPdfImport);
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ file: File; pages: number; known?: PdfImport } | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<"checking" | "sending" | null>(null);
  const [error, setError] = useState("");
  const [ordered, setOrdered] = useState(false);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setOrdered(false);
    setChosen(null);
    setConsent(false);
    if (!file.name.toLowerCase().endsWith(".pdf")) return setError(t("Wybierz plik PDF."));
    if (file.size > MAX_PDF_BYTES) return setError(t("Plik przekracza limit 20 MB."));
    setBusy("checking");
    try {
      // The viewer takes the bytes over, so the fingerprint comes first.
      const bytes = await file.arrayBuffer();
      const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const hash = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
      const known = imports.find((row) => row.file_hash === hash && (row.status === "review" || row.status === "saved"));
      const pdf = await openPdf(bytes);
      const pages = pdf.numPages;
      void pdf.loadingTask.destroy();
      if (pages > MAX_PDF_PAGES) setError(t("PDF może zawierać maksymalnie 50 stron. Podziel większy jadłospis."));
      else setChosen({ file, pages, known });
    } catch {
      setError(t("PDF jest uszkodzony lub zabezpieczony hasłem. Prześlij odblokowany dokument."));
    }
    setBusy(null);
  };

  const send = async () => {
    if (!chosen || busy || !userId || !(consent || chosen.known)) return;
    if (chosen.known?.storage_path)
      return void navigate({ to: "/import", search: { plan: chosen.known.id } });
    setBusy("sending");
    setError("");
    const fileId = crypto.randomUUID();
    try {
      const { error: uploadError } = await supabase.storage
        .from(PDF_BUCKET)
        .upload(`${userId}/${fileId}.pdf`, chosen.file, { contentType: "application/pdf" });
      if (uploadError) throw new Error("Nie udało się przesłać pliku. Nic nie zamówiono.");
      const result = await start({ data: { fileId, fileName: chosen.file.name, consent } });
      setChosen(null);
      setConsent(false);
      if (!result.ordered) {
        await refresh();
        await navigate({ to: "/import", search: { plan: result.id } });
      } else setOrdered(true);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Nie udało się odczytać PDF."));
    }
    await refresh();
    setBusy(null);
  };

  return (
    <section className="space-y-4">
      <h2 className="text-2xl">{t("Wgraj jadłospis")}</h2>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-label={t("Plik PDF z jadłospisem")}
        disabled={Boolean(busy)}
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          // Choosing the same file again must work after an error.
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-input p-4">
        <FileText aria-hidden className="size-8 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{chosen?.file.name ?? t("Jadłospis PDF")}</p>
          <p className="text-sm text-muted-foreground">
            {chosen
              ? `${t("Stron:")} ${chosen.pages}`
              : `${t("Maks. 20 MB · 50 stron")} · ${t("Odczyty na dobę:")} ${DAILY_AI_LIMITS.import}`}
          </p>
        </div>
      </div>
      <Button
        variant={chosen ? "ghost" : "default"}
        className="w-full"
        disabled={Boolean(busy)}
        onClick={() => input.current?.click()}
      >
        {busy === "checking" ? (
          <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />
        ) : (
          <Upload aria-hidden />
        )}
        {chosen ? t("Wybierz inny plik") : t("Wybierz PDF")}
      </Button>
      {chosen?.known && (
        <>
          <p>
            {t("Ten jadłospis jest już odczytany. Nic nie płacisz.")}
            {!chosen.known.storage_path &&
              ` ${t("Plik zapisze się na Twoim koncie, żeby pokazać stronę obok przepisu.")}`}
          </p>
          <Button className="w-full" disabled={Boolean(busy)} onClick={() => void send()}>
            {busy === "sending" ? t("Wysyłanie…") : t("Otwórz przepisy")}
          </Button>
        </>
      )}
      {chosen && !chosen.known && (
        <>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              {t(
                "Przepisy odczyta model Claude firmy Anthropic. Może ona przechowywać dokument i wynik do 29 dni, ale CHAPS usuwa zlecenie, gdy tylko odbierze przepisy.",
              )}
            </p>
            <p>
              {t(
                "Plik zapisze się też na Twoim koncie w CHAPS, żeby pokazać stronę obok przepisu. Widzisz go tylko Ty i w każdej chwili możesz go usunąć.",
              )}
            </p>
            <p>
              {t(
                "Jadłospis może zawierać dane o zdrowiu. Przed wysłaniem usuń z niego zbędne dane osobowe.",
              )}
            </p>
          </div>
          <label className="flex min-h-11 items-start gap-3">
            <Checkbox
              checked={consent}
              disabled={Boolean(busy)}
              onCheckedChange={(value) => setConsent(value === true)}
              className="mt-1"
            />
            {t("Zgadzam się na przekazanie tego PDF firmie Anthropic w celu odczytania przepisów.")}
          </label>
          <Button className="w-full" disabled={!consent || Boolean(busy)} onClick={() => void send()}>
            {busy === "sending" ? (
              <>
                <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" />{" "}
                {t("Wysyłanie…")}
              </>
            ) : (
              <>
                {t("Odczytaj przepisy")} ({t("ok.")} {price(chosen.pages)})
              </>
            )}
          </Button>
          {busy === "sending" && (
            <p role="status" className="text-sm">
              {t("Nie zamykaj strony, dopóki plik się nie wyśle.")}
            </p>
          )}
        </>
      )}
      {ordered && imports.some((row) => row.reading) && (
        <p role="status" className="rounded-lg bg-highlight-soft p-4">
          {t("Zamówione. Możesz zamknąć tę stronę.")}
        </p>
      )}
      {error && (
        <p role="alert" className="break-words text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

export function SignInToImport() {
  const { t } = useLanguage();
  return (
    <Button asChild className="w-full">
      <Link to="/auth">{t("Zaloguj się, aby wgrać jadłospis")}</Link>
    </Button>
  );
}
