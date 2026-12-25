import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useAuthState } from "@/lib/auth-state";
import { findEntry, type CookbookEntry } from "@/lib/cookbook";
import { useApprovedRecipes } from "@/lib/imported-recipes";
import { useLanguage } from "@/lib/language";
import { isImportedEntryId } from "@/lib/meal-entry";

/** Finds a recipe by the id in the address, or says why it can't be shown. */
export function RecipeGate({
  id,
  children,
}: {
  id: string;
  children: (entry: CookbookEntry) => ReactNode;
}) {
  const { t } = useLanguage();
  const { userId, ready } = useAuthState();
  const { rows, isLoading, isError, refetch } = useApprovedRecipes();
  const entry = findEntry(id, rows);
  if (entry) return <>{children(entry)}</>;

  const own = isImportedEntryId(id);
  if (own && (!ready || isLoading))
    return (
      <p role="status" className="py-10 text-center">
        {t("Wczytywanie przepisu…")}
      </p>
    );
  const signedOut = own && !userId;
  return (
    <div className="mx-auto max-w-md space-y-4 py-10 text-center">
      <h1 className="text-2xl">
        {t(
          signedOut
            ? "Zaloguj się, aby zobaczyć ten przepis"
            : isError
              ? "Nie udało się wczytać przepisu"
              : "Tego przepisu już nie ma",
        )}
      </h1>
      {signedOut ? (
        <Button asChild>
          <Link to="/auth">{t("Zaloguj się")}</Link>
        </Button>
      ) : isError ? (
        <Button onClick={() => void refetch()}>{t("Spróbuj ponownie")}</Button>
      ) : (
        <Button asChild>
          <Link to="/posilki">{t("Zobacz przepisy")}</Link>
        </Button>
      )}
    </div>
  );
}
