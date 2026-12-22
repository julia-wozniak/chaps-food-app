import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useAuthState } from "@/lib/auth-state";
import { listApprovedRecipes } from "@/lib/recipe-import.functions";
import type { ImportedRow } from "@/lib/meal-entry";

export const approvedRecipesQueryKey = (userId: string | null) => ["approved-recipes", userId ?? ""];

/**
 * The owner's approved imported recipes, shared by every screen that plans a day.
 * Disabled without a session, so server rendering never calls the authenticated function.
 */
export function useApprovedRecipes() {
  const { userId } = useAuthState();
  const list = useServerFn(listApprovedRecipes);
  const query = useQuery({
    queryKey: approvedRecipesQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
    queryFn: async (): Promise<ImportedRow[]> => {
      const rows = await list();
      return rows.map((row) => ({ id: row.id, import_id: row.import_id, recipe: row.recipe }));
    },
  });
  return {
    rows: (query.data ?? []) as ImportedRow[],
    isLoading: query.isPending && Boolean(userId),
    isError: query.isError,
    refetch: query.refetch,
  };
}
