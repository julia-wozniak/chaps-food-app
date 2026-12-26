import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Check, LoaderCircle, RefreshCw, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RecipeSections } from "@/components/RecipeSections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useHydrated } from "@/lib/app-store";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { DAILY_AI_LIMITS } from "@/lib/ai-usage";
import { PHOTO_PRICE_USD } from "@/lib/recipe-photo";
import {
  acceptRecipePhoto,
  orderRecipePhotos,
  rejectRecipePhoto,
} from "@/lib/recipe-photo.functions";
import {
  recipePhotosQueryKey,
  useAllRecipePhotos,
  useRecipePhotoUrl,
} from "@/lib/recipe-photo-query";

export const Route = createFileRoute("/zdjecia")({
  head: () => ({
    meta: [
      { title: "CHAPS – Zdjęcia dań" },
      { name: "description", content: "Zamów zdjęcia AI do swoich przepisów i oceń każde z nich." },
    ],
  }),
  component: PhotosPage,
});

type RecipePhoto = ReturnType<typeof useAllRecipePhotos>["photos"][number];

function PhotosPage() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  return (
    <AppShell wide title={t("Przepisy")}>
      <RecipeSections />
      {hydrated && <Photos />}
    </AppShell>
  );
}

function Photos() {
  const { t, language } = useLanguage();
  const { userId, ready } = useAuthState();
  const client = useQueryClient();
  const order = useServerFn(orderRecipePhotos);
  const { photos, isLoading, isError } = useAllRecipePhotos();
  const [toOrder, setToOrder] = useState<{ recipes: RecipePhoto[]; again: boolean } | null>(null);
  const [ordering, setOrdering] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = () => client.invalidateQueries({ queryKey: recipePhotosQueryKey(userId) });

  if (ready && !userId)
    return (
      <Button asChild>
        <Link to="/auth">{t("Zaloguj się, aby zobaczyć swoje przepisy")}</Link>
      </Button>
    );
  if (isError)
    return (
      <div className="space-y-2">
        <p role="alert" className="text-destructive">
          {t("Nie udało się wczytać zdjęć.")}
        </p>
        <Button variant="outline" onClick={() => void client.invalidateQueries()}>
          {t("Spróbuj ponownie")}
        </Button>
      </div>
    );
  if (!ready || isLoading)
    return (
      <p role="status" className="text-muted-foreground">
        {t("Wczytywanie zdjęć")}…
      </p>
    );
  if (!photos.length)
    return (
      <p>
        {t("Zdjęcia robimy do przepisów z Twojego PDF.")}{" "}
        <Link to="/import" className="font-semibold underline underline-offset-4">
          {t("Wgraj jadłospis")}
        </Link>
      </p>
    );

  const by = (state: RecipePhoto["state"]) => photos.filter((photo) => photo.state === state);
  const waiting = by("waiting");
  const processing = by("processing");
  const missing = by("missing");
  // One day's limit at most; the rest stays on the list.
  const batch = missing.slice(0, DAILY_AI_LIMITS.photo);
  const accepted = by("accepted");
  const price = (count: number) =>
    `${(count * PHOTO_PRICE_USD).toFixed(2).replace(".", language === "en" ? "." : ",")} $`;

  const confirm = async () => {
    if (!toOrder || ordering) return;
    setOrdering(true);
    setMessage("");
    const count = toOrder.recipes.length;
    try {
      const result = await order({
        data: {
          recipeIds: toOrder.recipes.map(({ row }) => row.id),
          consent: true,
          again: toOrder.again,
        },
      });
      setMessage(
        [
          `${t("Zamówione zdjęcia:")} ${result.ordered} ${t("z")} ${count}.`,
          result.problem && t(result.problem),
        ]
          .filter(Boolean)
          .join(" "),
      );
    } catch {
      setMessage(t("Nie udało się zamówić zdjęć. Sprawdź listę, zanim spróbujesz ponownie."));
    }
    await refresh();
    setOrdering(false);
    setToOrder(null);
  };

  return (
    <div className="space-y-10">
      {message && (
        <p role="status" className="rounded-lg bg-highlight-soft p-4">
          {message}
        </p>
      )}

      {processing.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2.5 text-2xl">
            <LoaderCircle
              aria-hidden
              className="size-6 animate-spin text-primary motion-reduce:animate-none"
            />
            {t("W przygotowaniu")}: {processing.length}
          </h2>
          <p className="mt-1">
            {t("Możesz zamknąć tę stronę. Gotowe zdjęcia będą tu czekać na Twoją ocenę.")}
          </p>
          <ul className="mt-2 text-sm text-muted-foreground">
            {processing.map(({ row }) => (
              <li key={row.id}>{row.recipe.name}</li>
            ))}
          </ul>
        </section>
      )}

      {waiting.length > 0 && (
        <section>
          <h2 className="text-2xl">
            {t("Do oceny")}: {waiting.length}
          </h2>
          <p className="mt-1">
            {t("Porównaj zdjęcie ze składnikami. AI może dodać coś, czego nie ma w przepisie.")}
          </p>
          <ul className="mt-5 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((photo) => (
              <PhotoToCheck
                key={photo.waiting!.id}
                photo={photo}
                onAgain={() => setToOrder({ recipes: [photo], again: true })}
                onChange={refresh}
              />
            ))}
          </ul>
        </section>
      )}

      {missing.length > 0 && (
        <section>
          <h2 className="text-2xl">
            {t("Bez zdjęcia")}: {missing.length}
          </h2>
          {missing.length > 1 && (
            <Button
              className="mt-4 w-full sm:w-auto"
              onClick={() => setToOrder({ recipes: batch, again: false })}
            >
              <Camera aria-hidden /> {t("Zrób zdjęcia")}: {batch.length} ({t("ok.")}{" "}
              {price(batch.length)})
            </Button>
          )}
          <ul className="mt-3 divide-y divide-border">
            {missing.map((photo) => (
              <li key={photo.row.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{photo.row.recipe.name}</p>
                  {photo.error && <p className="text-sm text-destructive">{t(photo.error)}</p>}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  aria-label={`${t("Zrób zdjęcie")}: ${photo.row.recipe.name}`}
                  onClick={() => setToOrder({ recipes: [photo], again: false })}
                >
                  <Camera aria-hidden /> {t("Zrób zdjęcie")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {accepted.length > 0 && (
        <section>
          <h2 className="text-2xl">
            {t("Zaakceptowane")}: {accepted.length}
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
            {accepted.map((photo) => (
              <li key={photo.row.id} className="flex flex-col">
                <PhotoImage photo={photo.accepted!} name={photo.row.recipe.name} />
                <p className="mt-2 flex-1 break-words text-sm font-semibold">
                  {photo.row.recipe.name}
                </p>
                {photo.error && <p className="text-sm text-destructive">{t(photo.error)}</p>}
                <Button
                  size="sm"
                  variant="ghost"
                  className="-ml-3 self-start text-primary"
                  aria-label={`${t("Zrób nowe")}: ${photo.row.recipe.name}`}
                  onClick={() => setToOrder({ recipes: [photo], again: true })}
                >
                  <RefreshCw aria-hidden /> {t("Zrób nowe")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog
        open={Boolean(toOrder)}
        onOpenChange={(open) => {
          if (!open && !ordering) setToOrder(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {toOrder?.recipes.length === 1
                ? t("Zamówić zdjęcie?")
                : `${t("Zamówić zdjęcia?")} (${toOrder?.recipes.length ?? 0})`}
            </DialogTitle>
            <DialogDescription>
              {toOrder?.recipes.length === 1 && (
                <strong className="block break-words">{toOrder.recipes[0]?.row.recipe.name}</strong>
              )}
              {t("Koszt: około")} {price(toOrder?.recipes.length ?? 0)}.{" "}
              {t(
                "Zdjęcia robi AI firmy Google przez serwis Fal.ai. Trafią tam nazwa, składniki i przygotowanie dania, bez danych Twojego konta.",
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button variant="outline" disabled={ordering} onClick={() => setToOrder(null)}>
              {t("Anuluj")}
            </Button>
            <Button disabled={ordering} onClick={() => void confirm()}>
              {ordering ? t("Zamawianie…") : t("Zgadzam się i zamawiam")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PhotoToCheck({
  photo,
  onAgain,
  onChange,
}: {
  photo: RecipePhoto;
  onAgain: () => void;
  onChange: () => Promise<unknown>;
}) {
  const { t } = useLanguage();
  const accept = useServerFn(acceptRecipePhoto);
  const reject = useServerFn(rejectRecipePhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { recipe } = photo.row;
  const job = photo.waiting!;
  const decide = async (action: typeof accept | typeof reject) => {
    setBusy(true);
    setError("");
    try {
      await action({ data: { id: job.id } });
      await onChange();
    } catch {
      setError(t("Nie udało się zapisać oceny. Spróbuj ponownie."));
    }
    setBusy(false);
  };
  return (
    <li className="flex flex-col">
      <PhotoImage photo={job} name={recipe.name} />
      <h3 className="mt-3 break-words text-lg leading-snug">{recipe.name}</h3>
      <p className="mt-1 flex-1 text-sm text-muted-foreground">
        {recipe.ingredients.map((item) => item.name).join(", ")}
      </p>
      <Button className="mt-3" disabled={busy} onClick={() => void decide(accept)}>
        <Check aria-hidden /> {t("Akceptuję")}
      </Button>
      <div className="mt-1 grid grid-cols-2 gap-1">
        <Button variant="ghost" disabled={busy} onClick={onAgain}>
          <RefreshCw aria-hidden /> {t("Zrób nowe")}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => void decide(reject)}>
          <X aria-hidden /> {t("Odrzuć")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

function PhotoImage({
  photo,
  name,
}: {
  photo: { id: string; storage_path: string | null };
  name: string;
}) {
  const { t } = useLanguage();
  const { data: src, isError } = useRecipePhotoUrl(photo);
  return (
    <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-muted">
      {src && (
        <>
          <img src={src} alt={name} className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute bottom-2 right-2 rounded-full bg-background px-2.5 py-1 text-xs">
            {t("Zdjęcie AI")}
          </span>
        </>
      )}
      {isError && <p className="p-4 text-sm">{t("Nie udało się wczytać zdjęcia.")}</p>}
    </div>
  );
}
