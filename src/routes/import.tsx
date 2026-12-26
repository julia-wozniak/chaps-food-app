import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { ImportList } from "@/components/ImportList";
import { ImportReview } from "@/components/ImportReview";
import { PdfUpload, SignInToImport } from "@/components/PdfUpload";
import { useHydrated } from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { useImports } from "@/lib/pdf-import-query";

export const Route = createFileRoute("/import")({
  /** `plan` opens the recipes of one import. */
  validateSearch: z.object({ plan: z.string().uuid().optional().catch(undefined) }),
  head: () => ({ meta: [
    { title: "CHAPS – Import jadłospisu PDF" },
    { name: "description", content: "Importuj jadłospis PDF, sprawdź odczytane składniki i instrukcje, a następnie zapisz własne przepisy." },
    { property: "og:title", content: "CHAPS – Import jadłospisu PDF" },
    { property: "og:description", content: "Twój jadłospis PDF i przepisy odczytane przez AI, z podglądem przed zapisem." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ImportPage,
});

function ImportPage() {
  const { plan } = Route.useSearch();
  const hydrated = useHydrated();
  return (
    <AppShell title="Import PDF" wide={Boolean(plan)}>
      {hydrated && <Import plan={plan} />}
    </AppShell>
  );
}

function Import({ plan }: { plan?: string }) {
  const { t } = useLanguage();
  const { userId, ready } = useAuthState();
  const { data: imports, isError } = useImports();
  if (ready && !userId) return <SignInToImport />;
  if (isError)
    return (
      <p role="alert" className="text-destructive">
        {t("Nie udało się odczytać historii importów.")}
      </p>
    );
  if (!imports)
    return (
      <p role="status" className="text-muted-foreground">
        {t("Wczytywanie jadłospisów")}…
      </p>
    );
  const row = imports.find(({ id, status }) => id === plan && (status === "review" || status === "saved"));
  if (row) return <ImportReview key={row.id} row={row} />;
  return (
    <div className="space-y-10">
      {imports.length > 0 && <ImportList imports={imports} />}
      <PdfUpload imports={imports} />
    </div>
  );
}
