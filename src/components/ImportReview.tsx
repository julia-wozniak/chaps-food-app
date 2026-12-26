import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Camera, Check, FileText, Pencil } from "lucide-react";
import { PdfPage } from "@/components/PdfPage";
import { ReadMissingPages } from "@/components/ReadMissingPages";
import { RecipeToCheck } from "@/components/RecipeToCheck";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuthState } from "@/lib/auth-state";
import { approvedRecipesQueryKey } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { useStoredPdf } from "@/lib/pdf-document";
import { amountsNotInPdf } from "@/lib/pdf-import";
import { useImportedRecipes, useRefreshImports, type PdfImport } from "@/lib/pdf-import-query";
import { deleteImportFile, saveRecipeImport } from "@/lib/recipe-import.functions";
import type { ImportedRecipe, RecipeExtraction } from "@/lib/recipe-import-schema";

/** Recipes from one PDF: places to check first, then all the others with one approval. */
export function ImportReview({ row }: { row: PdfImport }) {
  const { t } = useLanguage();
  const { data, isError, refetch } = useImportedRecipes(row);
  return (
    <div>
      <Link
        to="/import"
        className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"
      >
        <ArrowLeft aria-hidden className="size-4" /> {t("Twoje jadłospisy")}
      </Link>
      <h2 className="mt-1 break-words text-2xl">{row.file_name}</h2>
      {data ? (
        <Review key={JSON.stringify(row.parts)} row={row} saved={data} />
      ) : isError ? (
        <div className="mt-3 space-y-2">
          <p role="alert" className="text-destructive">
            {t("Nie udało się wczytać przepisów z tego jadłospisu.")}
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            {t("Spróbuj ponownie")}
          </Button>
        </div>
      ) : (
        <p role="status" className="mt-3 text-muted-foreground">
          {t("Wczytywanie przepisów")}…
        </p>
      )}
    </div>
  );
}

type Question = { key: string; recipe: ImportedRecipe; text: string; settle: () => void };

function Review({ row, saved }: { row: PdfImport; saved: RecipeExtraction }) {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const client = useQueryClient();
  const refresh = useRefreshImports();
  const save = useServerFn(saveRecipeImport);
  const file = useStoredPdf(row.storage_path);
  const [recipes, setRecipes] = useState(saved.recipes);
  const [removed, setRemoved] = useState<string[]>([]);
  const [settled, setSettled] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [page, setPage] = useState(saved.recipes[0]?.pages[0] ?? 1);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const review = row.status === "review";
  const locked = row.reading || busy;

  const store = (next: ImportedRecipe[], gone: string[], approve: boolean) => {
    // One after another, so an older version never replaces a newer one.
    const work = queue.current.then(() =>
      save({ data: { id: row.id, result: { ...saved, recipes: next }, removed: gone, approve } }),
    );
    queue.current = work.catch(() => undefined);
    return work;
  };
  /** While the plan waits for approval, every correction is kept at once. */
  const change = (next: ImportedRecipe[], gone = removed) => {
    setRecipes(next);
    setRemoved(gone);
    setChanged(true);
    setApproved(false);
    setError("");
    if (review)
      store(next, gone, false).catch((e: unknown) =>
        setError(t(e instanceof Error ? e.message : "Nie udało się zapisać przepisów.")),
      );
  };
  const update = (id: string | undefined, recipe: ImportedRecipe) =>
    change(recipes.map((other) => (other.id === id ? recipe : other)));

  const show = (next: number) => {
    setPage(next);
    if (!window.matchMedia("(min-width: 1024px)").matches) setSheet(true);
  };
  const edit = (recipe: ImportedRecipe) => {
    setOpen(recipe.id ?? null);
    setEditing(recipe.id ?? null);
    if (recipe.pages[0]) setPage(recipe.pages[0]);
  };

  const questions = useMemo<Question[]>(() => {
    if (!review) return [];
    return recipes.flatMap((recipe) => [
      ...(recipe.unclear ?? []).map((text, i) => ({
        key: `${recipe.id} ${i} ${text}`,
        recipe,
        text,
        settle: () => update(recipe.id, { ...recipe, unclear: recipe.unclear?.filter((_, j) => j !== i) }),
      })),
      ...amountsNotInPdf(recipe, file.texts ?? [])
        .map(({ name, amount }) => ({
          key: `${recipe.id} ${name} ${amount}`,
          recipe,
          text: `${t("Tej ilości nie ma w tekście strony PDF:")} ${name}, ${amount}.`,
        }))
        .filter(({ key }) => !settled.includes(key))
        .map((question) => ({ ...question, settle: () => setSettled((keys) => [...keys, question.key]) })),
    ]);
    // `update` always works on the recipes of this render, which are listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, removed, review, file.texts, settled, t]);

  const approve = async () => {
    setBusy(true);
    setError("");
    try {
      await store(recipes, removed, true);
      setApproved(true);
      setChanged(false);
      await Promise.all([
        refresh(),
        client.invalidateQueries({ queryKey: approvedRecipesQueryKey(userId) }),
      ]);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Nie udało się zapisać przepisów."));
    }
    setBusy(false);
  };

  const viewer = <PdfPage {...file} page={page} onPage={setPage} />;
  const pageButton = (recipe: ImportedRecipe) =>
    row.storage_path && recipe.pages[0] ? (
      <Button size="sm" variant="outline" onClick={() => show(recipe.pages[0]!)}>
        <FileText aria-hidden /> {t("Strona w PDF")}: {recipe.pages.join(", ")}
      </Button>
    ) : null;
  // The number check needs the text of the PDF, so approval waits for it.
  const checking = review && Boolean(row.storage_path) && !file.texts && !file.failed;
  const unnamed = recipes.some((recipe) => !recipe.name.trim());

  return (
    <div className="mt-4 lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-x-12">
      <div className="space-y-9">
        {row.reading ? (
          <p role="status" className="rounded-lg bg-highlight-soft p-4">
            {t("Trwa odczyt brakujących stron. Poprawisz przepisy, gdy się skończy.")}
          </p>
        ) : (
          row.parts.some((part) => part.status === "failed") &&
          row.storage_path && <ReadMissingPages row={row} />
        )}
        {saved.warnings.length > 0 && (
          <section>
            <h3 className="text-lg">{t("Uwagi AI o dokumencie")}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
              {saved.warnings.map((warning, i) => (
                <li key={i} className="break-words">
                  {warning}
                </li>
              ))}
            </ul>
          </section>
        )}

        {questions.length > 0 && (
          <section>
            <h3 className="text-xl">
              {t("Do sprawdzenia")}: {questions.length}
            </h3>
            <p className="mt-1">{t("Porównaj te miejsca ze stroną PDF. CHAPS niczego nie zgaduje.")}</p>
            <ul className="mt-2 divide-y divide-border">
              {questions.map(({ key, recipe, text, settle }) => (
                <li key={key} className="py-4">
                  <p className="font-semibold">{recipe.name}</p>
                  <p className="mt-0.5 break-words">{text}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {pageButton(recipe)}
                    <Button size="sm" variant="outline" disabled={locked} onClick={() => edit(recipe)}>
                      <Pencil aria-hidden /> {t("Popraw")}
                    </Button>
                    <Button size="sm" disabled={locked} onClick={settle}>
                      <Check aria-hidden /> {t("Sprawdzone")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="text-xl">
            {t("Przepisy")}: {recipes.length}
          </h3>
          {recipes.length === 0 && <p className="mt-1">{t("Nie znaleziono przepisów w dokumencie.")}</p>}
          <ul className="mt-2 divide-y divide-border border-y border-border">
            {recipes.map((recipe) => (
              <RecipeToCheck
                key={recipe.id}
                recipe={recipe}
                open={open === recipe.id}
                editing={editing === recipe.id}
                locked={locked}
                pageButton={pageButton(recipe)}
                onToggle={() => {
                  const next = open === recipe.id ? null : (recipe.id ?? null);
                  setOpen(next);
                  setEditing(null);
                  if (next && recipe.pages[0]) setPage(recipe.pages[0]);
                }}
                onEdit={() => edit(recipe)}
                onDone={(next) => {
                  setEditing(null);
                  if (next) update(recipe.id, next);
                }}
                onRemove={() => {
                  setEditing(null);
                  change(
                    recipes.filter((other) => other.id !== recipe.id),
                    recipe.id ? [...removed, recipe.id] : removed,
                  );
                }}
              />
            ))}
          </ul>
        </section>

        <div className="space-y-3">
          {error && (
            <p role="alert" className="break-words text-destructive">
              {error}
            </p>
          )}
          {approved && !changed ? (
            <>
              <p role="status" className="rounded-lg bg-success-soft p-4 text-success-foreground">
                {t("Przepisy są już w Twojej książce kucharskiej.")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button asChild>
                  <Link to="/zdjecia">
                    <Camera aria-hidden /> {t("Dodaj zdjęcia dań")}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/posilki">{t("Zobacz przepisy")}</Link>
                </Button>
              </div>
            </>
          ) : (
            (review || changed) && (
              <>
                {questions.length > 0 && (
                  <p>{t("Najpierw sprawdź wszystkie miejsca z listy „Do sprawdzenia”.")}</p>
                )}
                <Button
                  className="w-full"
                  disabled={
                    locked || checking || unnamed || !recipes.length || questions.length > 0 || editing !== null
                  }
                  onClick={() => void approve()}
                >
                  <Check aria-hidden />{" "}
                  {busy
                    ? t("Zapisywanie…")
                    : review
                      ? `${t("Zatwierdź przepisy")}: ${recipes.length}`
                      : t("Zapisz zmiany")}
                </Button>
              </>
            )
          )}
        </div>
        <StoredFile row={row} />
      </div>

      {row.storage_path && (
        <>
          <aside className="hidden lg:block">
            <div className="sticky top-20">{viewer}</div>
          </aside>
          <Dialog open={sheet} onOpenChange={setSheet}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("Oryginalny PDF")}</DialogTitle>
                <DialogDescription className="sr-only">
                  {t("Strona z PDF do porównania z przepisem.")}
                </DialogDescription>
              </DialogHeader>
              {viewer}
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}

/** Says whether the PDF is kept on the account and lets the person delete only the file. */
function StoredFile({ row }: { row: PdfImport }) {
  const { t } = useLanguage();
  const refresh = useRefreshImports();
  const remove = useServerFn(deleteImportFile);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (asking) heading.current?.focus();
  }, [asking]);
  if (!row.storage_path)
    return (
      <p className="text-sm text-muted-foreground">
        {t(
          "Pliku PDF nie ma na Twoim koncie, więc nie pokażemy strony obok przepisu. Możesz go dodać, wybierając ten sam plik w „Wgraj jadłospis”. To nic nie kosztuje.",
        )}
      </p>
    );
  if (row.reading) return null;
  return (
    <div className="text-sm">
      {asking ? (
        <>
          <p ref={heading} tabIndex={-1} className="outline-none">
            {t("Usunąć plik PDF? Przepisy zostaną, ale zniknie strona obok przepisu.")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              {t("Anuluj")}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await remove({ data: { id: row.id } });
                  await refresh();
                } catch (e) {
                  setError(t(e instanceof Error ? e.message : "Nie udało się usunąć pliku. Spróbuj ponownie."));
                }
                setBusy(false);
              }}
            >
              {t("Usuń plik PDF")}
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            {t("Plik PDF jest zapisany na Twoim koncie. Widzisz go tylko Ty.")}
          </p>
          <Button size="sm" variant="ghost" className="-ml-3 text-primary" onClick={() => setAsking(true)}>
            {t("Usuń plik PDF")}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
