import { useLanguage } from "@/lib/language";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthState } from "@/lib/auth-state";
import { FileText, Upload, LoaderCircle, Check, Mail, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  deleteRecipeImport,
  extractPdfRecipes,
  listRecipeImports,
  saveRecipeImport,
  saveRecipeReview,
} from "@/lib/recipe-import.functions";
import { DAILY_AI_LIMITS } from "@/lib/ai-usage";
import { RecipePhoto } from "@/components/RecipePhoto";
import {
  MAX_PDF_BYTES,
  type ImportedRecipe,
  type RecipeExtraction,
} from "@/lib/recipe-import-schema";

type ImportHistory = Awaited<ReturnType<typeof listRecipeImports>>;

export function RecipeImporter() {
  const { t } = useLanguage();
  const extract = useServerFn(extractPdfRecipes);
  const list = useServerFn(listRecipeImports);
  const save = useServerFn(saveRecipeImport);
  const saveReview = useServerFn(saveRecipeReview);
  const removeImport = useServerFn(deleteRecipeImport);
  const fileInput = useRef<HTMLInputElement>(null);
  const pdfUrl = useRef<string | null>(null);
  const { userId, ready } = useAuthState();
  const signedIn = ready ? Boolean(userId) : null;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<ImportHistory>([]);
  const [result, setResult] = useState<RecipeExtraction | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [retry, setRetry] = useState(false);
  const [toDelete, setToDelete] = useState<ImportHistory[number] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (userId) {
        try {
          const rows = await list();
          if (active) setHistory(rows);
        } catch {
          if (active) setError(t("Nie udało się odczytać historii importów."));
        }
      } else {
        setHistory([]);
        setResult(null);
        setImportId(null);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [list, userId]);

  useEffect(
    () => () => {
      if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current);
    },
    [],
  );

  const selectFile = (selected: File | undefined) => {
    setError("");
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith(".pdf")) {
      setError(t("Wybierz plik PDF."));
      return;
    }
    if (selected.size > MAX_PDF_BYTES) {
      setError(t("Plik przekracza limit 20 MB."));
      return;
    }
    if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current);
    pdfUrl.current = URL.createObjectURL(selected);
    setSourceUrl(pdfUrl.current);
    setFile(selected);
    setConsent(false);
    setResult(null);
    setImportId(null);
    setSaved(false);
    setRetry(false);
  };

  const run = async () => {
    if (!file || !consent || busy) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("consent", "yes");
      if (retry) form.set("retry", "yes");
      const response = await extract({ data: form });
      setResult(response.result);
      setImportId(response.id);
      setSaved(false);
      setRetry(false);
    } catch (e) {
      setRetry(true);
      setError(e instanceof Error ? e.message : t("Nie udało się odczytać PDF."));
    } finally {
      setBusy(false);
      try {
        setHistory(await list());
      } catch {
        /* Keep the extraction result visible. */
      }
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await removeImport({ data: { id: toDelete.id } });
      setHistory((rows) => rows.filter((row) => row.id !== toDelete.id));
      if (importId === toDelete.id) {
        setResult(null);
        setImportId(null);
        setSaved(false);
      }
      setToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["approved-recipes", userId] });
    } catch (e) {
      setDeleteError(
        e instanceof Error ? e.message : "Nie udało się usunąć importu. Spróbuj ponownie.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const updateRecipe = (index: number, recipe: ImportedRecipe) => {
    setResult((current) =>
      current
        ? { ...current, recipes: current.recipes.map((r, i) => (i === index ? recipe : r)) }
        : current,
    );
    setSaved(false);
  };

  return (
    <div className="space-y-7">
      <section className="space-y-4">
        <h2 className="text-xl">{t("Tw\xF3j jad\u0142ospis z PDF")}</h2>
        {signedIn === null ? (
          <LoaderCircle
            aria-label={t("Sprawdzanie logowania")}
            className="h-5 w-5 animate-spin motion-reduce:animate-none"
          />
        ) : !signedIn ? (
          <Button asChild className="w-full">
            <Link to="/auth">
              <Mail className="h-4 w-4" />
              {t("Zaloguj się")}
            </Link>
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy || saving}
              onClick={async () => {
                await queryClient.cancelQueries();
                queryClient.clear();
                const { error: signOutError } = await supabase.auth.signOut();
                if (signOutError) {
                  setError(t("Nie udało się wylogować. Spróbuj ponownie."));
                  return;
                }
                setHistory([]);
                setResult(null);
                setImportId(null);
                setFile(null);
                setConsent(false);
                setError("");
                await navigate({ to: "/auth", replace: true });
              }}
            >
              <LogOut className="h-4 w-4" /> {t("Wyloguj si\u0119")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              aria-label={t("Plik PDF z jadłospisem")}
              disabled={busy}
              onChange={(e) => selectFile(e.target.files?.[0])}
            />
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-dashed border-input p-4 [&>button]:col-span-2 sm:[&>button]:col-span-1 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              <FileText className="h-8 w-8 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">
                  {file?.name ?? t("Jadłospis PDF")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · ` : ""}
                  {t("Maks. 20 MB \xB7 50 stron")} · {t("Odczyty na dobę:")} {DAILY_AI_LIMITS.import}
                </p>
              </div>
              <Button variant="outline" disabled={busy} onClick={() => fileInput.current?.click()}>
                <Upload className="h-4 w-4" /> {t("Wybierz PDF")}
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t(
                "PDF trafi do firmy Anthropic, której model Claude odczyta przepisy. Jadłospis może zawierać dane o zdrowiu – przed wysłaniem usuń z niego zbędne dane osobowe. CHAPS nie przechowuje pliku PDF, zapisuje tylko odczytane przepisy na Twoim koncie.",
              )}
            </p>
            <label className="flex items-start gap-3 text-sm leading-relaxed">
              <Checkbox
                checked={consent}
                disabled={busy}
                onCheckedChange={(value) => setConsent(value === true)}
                className="mt-1"
              />{" "}
              {t("Zgadzam się na przekazanie tego PDF firmie Anthropic w celu odczytania przepisów.")}
            </label>
            <Button disabled={!file || !consent || busy} onClick={run} className="w-full">
              {busy ? (
                <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              {busy ? t("Odczytywanie jadłospisu…") : retry ? t("Spróbuj ponownie") : t("Wyodrębnij przepisy")}
            </Button>
            {busy && (
              <p role="status" className="text-sm text-muted-foreground">
                {t("Odczyt mo\u017Ce potrwa\u0107 kilka minut. Nie zamykaj tej strony.")}
              </p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="break-words text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="space-y-4 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl">
              {t("Przepisy (")}
              {result.recipes.length})
            </h2>
            {sourceUrl && (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline"
              >
                {t("Otw\xF3rz oryginalny PDF")}
              </a>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              "Sprawd\u017A sk\u0142adniki, ilo\u015Bci i instrukcje z orygina\u0142em. AI mo\u017Ce pope\u0142ni\u0107 b\u0142\u0119dy, szczeg\xF3lnie przy skanach. Brakuj\u0105ce informacje nie s\u0105 uzupe\u0142niane.",
            )}
          </p>
          {result.warnings.map((warning, i) => (
            <p key={i} className="text-sm text-destructive">
              {warning}
            </p>
          ))}
          {result.recipes.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t("Nie znaleziono przepis\xF3w w dokumencie.")}
            </p>
          )}
          {result.recipes.map((recipe, index) => (
            <details key={recipe.id ?? index} className="rounded-lg border border-border bg-card p-4">
              <summary className="cursor-pointer break-words text-sm font-semibold">
                {recipe.name}{" "}
                <span className="font-normal text-muted-foreground">
                  {t("\xB7 str.")} {recipe.pages.join(", ") || "–"}
                </span>
              </summary>
              <div className="mt-4 space-y-4">
                {importId && (
                  <RecipePhoto
                    key={`${importId}-${recipe.id ?? index}`}
                    importId={importId}
                    recipe={recipe}
                    editable
                    prepare={async () => {
                      await saveReview({ data: { id: importId, result } });
                      await queryClient.invalidateQueries({
                        queryKey: ["approved-recipes", userId],
                      });
                    }}
                  />
                )}
                <label className="block space-y-1 text-xs font-medium">
                  {t("Nazwa przepisu")}
                  <Input
                    value={recipe.name}
                    onChange={(e) => updateRecipe(index, { ...recipe, name: e.target.value })}
                  />
                </label>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">{t("Sk\u0142adniki")}</h3>
                  {recipe.ingredients.map((ingredient, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                          aria-label={`Składnik ${i + 1}`}
                          value={ingredient.name}
                          onChange={(e) =>
                            updateRecipe(index, {
                              ...recipe,
                              ingredients: recipe.ingredients.map((ing, j) =>
                                j === i ? { ...ing, name: e.target.value } : ing,
                              ),
                            })
                          }
                        />
                        <Input
                          aria-label={`Ilość składnika ${i + 1}`}
                          value={ingredient.amount}
                          onChange={(e) =>
                            updateRecipe(index, {
                              ...recipe,
                              ingredients: recipe.ingredients.map((ing, j) =>
                                j === i ? { ...ing, amount: e.target.value } : ing,
                              ),
                            })
                          }
                        />
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        title={t("Usuń składnik")}
                        aria-label={`Usuń składnik ${i + 1}`}
                        onClick={() =>
                          updateRecipe(index, {
                            ...recipe,
                            ingredients: recipe.ingredients.filter((_, j) => j !== i),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateRecipe(index, {
                        ...recipe,
                        ingredients: [...recipe.ingredients, { name: "", amount: "" }],
                      })
                    }
                  >
                    {t("Dodaj sk\u0142adnik")}
                  </Button>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">{t("Instrukcje")}</h3>
                  {recipe.steps.map((step, i) => (
                    <label key={i} className="block space-y-1 text-xs">
                      {t("Krok")} {i + 1}
                      <Textarea
                        value={step}
                        onChange={(e) =>
                          updateRecipe(index, {
                            ...recipe,
                            steps: recipe.steps.map((s, j) => (j === i ? e.target.value : s)),
                          })
                        }
                      />
                    </label>
                  ))}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateRecipe(index, { ...recipe, steps: [...recipe.steps, ""] })}
                  >
                    {t("Dodaj krok")}
                  </Button>
                </div>
                <label className="block space-y-1 text-xs">
                  {t("Pozosta\u0142e informacje z PDF")}
                  <Textarea
                    value={recipe.notes}
                    onChange={(e) => updateRecipe(index, { ...recipe, notes: e.target.value })}
                  />
                </label>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setResult({ ...result, recipes: result.recipes.filter((_, i) => i !== index) });
                    setSaved(false);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> {t("Usu\u0144 przepis")}
                </Button>
              </div>
            </details>
          ))}
          <Button
            className="w-full"
            disabled={
              saving ||
              saved ||
              !result.recipes.length ||
              result.recipes.some((r) => !r.name.trim())
            }
            onClick={async () => {
              if (!importId) return;
              setSaving(true);
              setError("");
              try {
                await save({ data: { id: importId, result } });
                setSaved(true);
                await queryClient.invalidateQueries({ queryKey: ["approved-recipes", userId] });
                setHistory(await list());
              } catch (e) {
                setError(e instanceof Error ? e.message : t("Nie udało się zapisać przepisów."));
              } finally {
                setSaving(false);
              }
            }}
          >
            <Check className="h-4 w-4" />{" "}
            {saved
              ? t("Przepisy zapisane")
              : saving
                ? "Zapisywanie…"
                : t("Zatwierdź i zapisz przepisy")}
          </Button>
          {saved && (
            <Button asChild variant="outline" className="w-full">
              <Link to="/posilki">{t("Zobacz w Posi\u0142kach")}</Link>
            </Button>
          )}
        </section>
      )}

      {signedIn && history.length > 0 && (
        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="text-xl">{t("Twoje importy")}</h2>
          {history.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 border-b border-border py-3"
            >
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{item.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {item.page_count} {t("str. \xB7")}{" "}
                  {item.status === "saved"
                    ? "Zapisany"
                    : item.status === "review"
                      ? t("Do sprawdzenia")
                      : item.status === "processing"
                        ? t("Rozpoczęty – wynik niepotwierdzony")
                        : t("Odczyt zatrzymany")}
                </p>
                {item.error_message && (
                  <p className="mt-1 text-xs text-destructive">{item.error_message}</p>
                )}
                {(item.status === "failed" || item.status === "unknown") && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Aby spróbować ponownie, wybierz ten sam plik jeszcze raz.")}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
              {item.result && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setResult(item.result);
                    setImportId(item.id);
                    setSaved(item.status === "saved");
                    setSourceUrl(null);
                    setError("");
                  }}
                >
                  {t("Otw\xF3rz")}
                </Button>
              )}
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={busy || saving}
                  aria-label={`${t("Usuń import")}: ${item.file_name}`}
                  title={t("Usuń import")}
                  onClick={() => {
                    setDeleteError("");
                    setToDelete(item);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}
      <Dialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setToDelete(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Usunąć ten import?")}</DialogTitle>
            <DialogDescription>
              <strong className="break-words">{toDelete?.file_name}</strong>
              <br />
              {t(
                "Znikną też przepisy i zdjęcia z tego dokumentu. W dniach, w których są zaplanowane, trzeba będzie wybrać inny posiłek. Tego nie da się cofnąć.",
              )}
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {t(deleteError)}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" disabled={deleting} onClick={() => setToDelete(null)}>
              {t("Anuluj")}
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>
              {deleting ? t("Usuwanie…") : t("Usuń import")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
