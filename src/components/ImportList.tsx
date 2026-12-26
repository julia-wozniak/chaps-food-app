import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle, Trash2 } from "lucide-react";
import { ReadMissingPages } from "@/components/ReadMissingPages";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthState } from "@/lib/auth-state";
import { approvedRecipesQueryKey } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { useRefreshImports, type PdfImport } from "@/lib/pdf-import-query";
import { cancelPdfImport, deleteRecipeImport } from "@/lib/recipe-import.functions";

/** The person's meal plans with what is happening to each and the next step. */
export function ImportList({ imports }: { imports: PdfImport[] }) {
  const { t } = useLanguage();
  const [toDelete, setToDelete] = useState<PdfImport | null>(null);
  return (
    <section>
      <h2 className="text-2xl">{t("Twoje jadłospisy")}</h2>
      <ul className="mt-2 divide-y divide-border">
        {imports.map((row) => (
          <ImportRow key={row.id} row={row} onDelete={() => setToDelete(row)} />
        ))}
      </ul>
      <DeleteDialog row={toDelete} onClose={() => setToDelete(null)} />
    </section>
  );
}

function ImportRow({ row, onDelete }: { row: PdfImport; onDelete: () => void }) {
  const { t } = useLanguage();
  const open = row.status === "review" || row.status === "saved";
  const failed = row.parts.some((part) => part.status === "failed");
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg leading-snug">{row.file_name}</h3>
          <p className="text-sm text-muted-foreground">
            {t("Stron:")} {row.page_count} ·{" "}
            {row.reading
              ? t("W trakcie odczytu")
              : row.status === "saved"
                ? t("W Twoich przepisach")
                : row.status === "review"
                  ? t("Czeka na sprawdzenie")
                  : t("Odczyt zatrzymany")}
          </p>
        </div>
        {!row.reading && (
          <Button
            variant="ghost"
            size="icon"
            className="-mr-3 -mt-1"
            aria-label={`${t("Usuń jadłospis")}: ${row.file_name}`}
            title={t("Usuń jadłospis")}
            onClick={onDelete}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      {row.reading && <Reading row={row} />}
      {!row.reading && row.error_message && (
        <p className="mt-2 text-destructive">{t(row.error_message)}</p>
      )}
      {!row.reading && !open && !(failed && row.storage_path) && (
        <p className="mt-2">{t("Aby spróbować ponownie, wybierz ten sam plik jeszcze raz.")}</p>
      )}
      {!row.reading && failed && row.storage_path && (
        <div className="mt-3">
          <ReadMissingPages row={row} />
        </div>
      )}
      {open && (
        <Button asChild className="mt-3" variant={row.status === "review" ? "default" : "outline"}>
          <Link to="/import" search={{ plan: row.id }}>
            {row.status === "review" ? t("Sprawdź przepisy") : t("Zobacz i popraw")}
          </Link>
        </Button>
      )}
    </li>
  );
}

function Reading({ row }: { row: PdfImport }) {
  const { t } = useLanguage();
  const refresh = useRefreshImports();
  const cancel = useServerFn(cancelPdfImport);
  const [state, setState] = useState<"idle" | "busy" | "stopping">("idle");
  const [error, setError] = useState("");
  return (
    <div className="mt-3 rounded-lg bg-highlight-soft p-4">
      <p role="status" className="flex items-start gap-2.5">
        <LoaderCircle
          aria-hidden
          className="mt-0.5 size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
        />
        <span>
          {state === "stopping"
            ? t("Przerywam odczyt. To może potrwać kilka minut.")
            : t("AI czyta jadłospis. Zwykle trwa to do godziny, najdłużej 24 godziny. Możesz zamknąć tę stronę.")}
        </span>
      </p>
      {state !== "stopping" && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-1 text-primary"
          disabled={state === "busy"}
          onClick={async () => {
            setState("busy");
            setError("");
            try {
              await cancel({ data: { id: row.id } });
              setState("stopping");
              await refresh();
            } catch (e) {
              setState("idle");
              setError(t(e instanceof Error ? e.message : "Nie udało się przerwać odczytu. Spróbuj ponownie."));
            }
          }}
        >
          {t("Przerwij odczyt")}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function DeleteDialog({ row, onClose }: { row: PdfImport | null; onClose: () => void }) {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const client = useQueryClient();
  const refresh = useRefreshImports();
  const remove = useServerFn(deleteRecipeImport);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    if (busy) return;
    setError("");
    onClose();
  };
  const confirm = async () => {
    if (!row) return;
    setBusy(true);
    setError("");
    try {
      await remove({ data: { id: row.id } });
      await Promise.all([
        refresh(),
        client.invalidateQueries({ queryKey: approvedRecipesQueryKey(userId) }),
      ]);
      onClose();
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Nie udało się usunąć importu. Spróbuj ponownie."));
    }
    setBusy(false);
  };
  return (
    <Dialog open={Boolean(row)} onOpenChange={(next) => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Usunąć ten jadłospis?")}</DialogTitle>
          <DialogDescription>
            <strong className="block break-words">{row?.file_name}</strong>
            {t(
              "Znikną też plik PDF, przepisy i zdjęcia z tego dokumentu. W dniach, w których są zaplanowane, trzeba będzie wybrać inny posiłek. Tego nie da się cofnąć.",
            )}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" disabled={busy} onClick={close}>
            {t("Anuluj")}
          </Button>
          <Button variant="destructive" disabled={busy} onClick={() => void confirm()}>
            {busy ? t("Usuwanie…") : t("Usuń jadłospis")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
