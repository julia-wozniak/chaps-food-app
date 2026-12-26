import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuthState } from "@/lib/auth-state";
import { collectPdfImports, getImportedRecipes, listRecipeImports } from "@/lib/recipe-import.functions";

const importsKey = (userId: string | null) => ["recipe-imports", userId ?? ""];
const recipesKey = (userId: string | null, id: string) => ["imported-recipes", userId ?? "", id];

export type PdfImport = Awaited<ReturnType<typeof listRecipeImports>>[number];

/** The person's meal plans. While one is being read, the results are collected as soon as they are ready. */
export function useImports() {
  const { userId } = useAuthState();
  const client = useQueryClient();
  const list = useServerFn(listRecipeImports);
  const collect = useServerFn(collectPdfImports);
  const imports = useQuery({
    queryKey: importsKey(userId),
    enabled: Boolean(userId),
    staleTime: 30_000,
    queryFn: () => list(),
  });
  useQuery({
    queryKey: ["collect-imports", userId],
    enabled: Boolean(imports.data?.some((row) => row.collect)),
    staleTime: 0,
    refetchInterval: 15_000,
    queryFn: async () => {
      const result = await collect();
      await client.invalidateQueries({ queryKey: importsKey(userId) });
      return result;
    },
  });
  return imports;
}

/** Recipes of one meal plan as last saved, with the person's corrections. */
export function useImportedRecipes(row: PdfImport) {
  const { userId } = useAuthState();
  const get = useServerFn(getImportedRecipes);
  return useQuery({
    // A finished read of missing pages changes the parts, so the recipes are loaded again.
    queryKey: [...recipesKey(userId, row.id), JSON.stringify(row.parts)],
    staleTime: Infinity,
    gcTime: 0,
    queryFn: () => get({ data: { id: row.id } }),
  });
}

export function useRefreshImports() {
  const { userId } = useAuthState();
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: importsKey(userId) });
}
