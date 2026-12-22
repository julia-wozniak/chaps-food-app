import { useLanguage } from "@/lib/language";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Check, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuthState } from "@/lib/auth-state";
import {
  acceptRecipePhoto,
  generateRecipePhoto,
  listRecipePhotos,
} from "@/lib/recipe-photo.functions";
import { photoRecipeContent, photoRecipeHash, PHOTO_BUCKET } from "@/lib/recipe-photo";
import type { ImportedRecipe } from "@/lib/recipe-import-schema";

export function RecipePhoto({
  importId,
  recipe,
  editable = false,
  prepare,
  cover = false,
}: {
  cover?: boolean;
  importId: string;
  recipe: ImportedRecipe;
  editable?: boolean;
  prepare?: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const list = useServerFn(listRecipePhotos);
  const generate = useServerFn(generateRecipePhoto);
  const accept = useServerFn(acceptRecipePhoto);
  const client = useQueryClient();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const { data: hash } = useQuery({
    queryKey: ["photo-recipe-hash", photoRecipeContent(recipe)],
    queryFn: () => photoRecipeHash(recipe),
  });
  const photos = useQuery({
    queryKey: ["recipe-photos", userId, importId],
    enabled: Boolean(userId),
    queryFn: () => list({ data: { importId } }),
  });
  const matched = photos.data?.filter((photo) => photo.recipe_hash === hash) ?? [];
  const accepted = matched.find((photo) => photo.status === "ready" && photo.accepted);
  const newestReady = matched.find((photo) => photo.status === "ready");
  const pending = newestReady && !newestReady.accepted ? newestReady : undefined;
  const visible = editable ? (pending ?? accepted) : accepted;
  const unresolved = matched.find((photo) => ["processing", "unknown"].includes(photo.status));
  const { data: image, isError: imageError } = useQuery({
    queryKey: ["recipe-photo-url", userId, visible?.id],
    enabled: Boolean(userId && visible?.storage_path),
    staleTime: 20 * 60 * 1000,
    refetchInterval: 20 * 60 * 1000,
    queryFn: async () => {
      if (!visible?.storage_path) return null;
      const { data, error } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrl(visible.storage_path, 3600);
      if (error) throw new Error(t("Nie udało się wczytać zdjęcia."));
      return data.signedUrl;
    },
  });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["recipe-photos", userId, importId] });
    await client.invalidateQueries({ queryKey: ["approved-recipes", userId] });
  };
  if (!userId) return null;
  if (!editable && !visible) return null;
  return (
    <div className={cover ? "h-full" : "space-y-3"}>
      {image && (
        <figure className={cover ? "h-full" : "space-y-1"}>
          <img
            src={image}
            alt={recipe.name}
            className={cover ? "h-full w-full object-cover" : "aspect-square w-full rounded-lg object-cover"}
          />
          <figcaption hidden={cover} className="text-xs text-muted-foreground">
            {t("Ilustracja AI")}
            {pending && editable ? t(" · do zatwierdzenia") : ""}
          </figcaption>
        </figure>
      )}
      {(photos.isError || imageError) && (
        <p role="alert" className="text-sm text-destructive">
          {t("Nie uda\u0142o si\u0119 wczyta\u0107 zdj\u0119\u0107.")}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              void photos.refetch();
              void client.invalidateQueries({ queryKey: ["recipe-photo-url", userId] });
            }}
          >
            {t("Od\u015Bwie\u017C")}
          </Button>
        </p>
      )}
      {editable && (
        <>
          {hash && photos.data?.length && !matched.length ? (
            <p className="text-xs text-muted-foreground">
              {t(
                "Przepis zosta\u0142 zmieniony. Poprzednie zdj\u0119cie mo\u017Ce ju\u017C nie pasowa\u0107 do sk\u0142adnik\xF3w lub przygotowania.",
              )}
            </p>
          ) : null}
          {photos.isPending && (
            <LoaderCircle
              aria-label={t("Wczytywanie zdjęć")}
              className="h-4 w-4 animate-spin motion-reduce:animate-none"
            />
          )}
          {pending && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (lock.current) return;
                lock.current = true;
                setBusy(true);
                setError("");
                try {
                  await accept({ data: { id: pending.id } });
                  await refresh();
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : t("Nie udało się zatwierdzić zdjęcia."),
                  );
                } finally {
                  lock.current = false;
                  setBusy(false);
                }
              }}
            >
              <Check className="h-4 w-4" />
              {t("Zatwierd\u017A zdj\u0119cie")}
            </Button>
          )}
          {unresolved ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t(
                "Wynik poprzedniej generacji jest niepotwierdzony. Operacja mog\u0142a by\u0107 p\u0142atna \u2014 sprawd\u017A rozliczenie przed ponowieniem.",
              )}
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {t(
                  "Fal.ai · FLUX Schnell · jedno zdjęcie 1024 × 1024. Koszt pokrywany z konta Fal.ai właściciela CHAPS, według aktualnego cennika. Każda nowa wersja jest osobną płatną operacją.",
                )}
              </p>
              <label className="flex items-start gap-2 text-xs leading-relaxed">
                <Checkbox
                  checked={consent}
                  disabled={busy}
                  onCheckedChange={(value) => setConsent(value === true)}
                />
                {t(
                  "Zgadzam się na przekazanie nazwy, składników i przygotowania potrawy do Fal.ai oraz płatne wygenerowanie jednego zdjęcia.",
                )}
              </label>
              <Button
                variant="outline"
                disabled={busy || !consent || !hash || photos.isPending || photos.isError}
                onClick={async () => {
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  setError("");
                  try {
                    await prepare?.();
                    await generate({
                      data: {
                        importId,
                        recipe,
                        requestId: crypto.randomUUID(),
                        consent: true,
                        regenerate: matched.some((photo) => photo.status === "ready"),
                      },
                    });
                  } catch (e) {
                    setError(
                      e instanceof Error ? e.message : t("Nie udało się wygenerować zdjęcia."),
                    );
                  } finally {
                    try {
                      await refresh();
                    } finally {
                      lock.current = false;
                      setBusy(false);
                      setConsent(false);
                    }
                  }
                }}
              >
                {busy ? (
                  <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                ) : matched.some((photo) => photo.status === "ready") ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                {busy
                  ? t("Przetwarzanie…")
                  : matched.some((photo) => photo.status === "ready")
                    ? t("Wygeneruj ponownie")
                    : t("Generuj zdjęcie")}
              </Button>
            </>
          )}
          {matched.find((photo) => photo.status === "failed")?.error_message && (
            <p className="text-sm text-destructive">
              {matched.find((photo) => photo.status === "failed")?.error_message}
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="break-words text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
