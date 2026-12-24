import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { removePhotoFolder } from "./photo-files";

/** The API returns at most this many rows at once. */
const PAGE = 1000;

/** Everything CHAPS stores for the caller, except the photo files themselves. */
export const exportAccountData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;
    const all = async <T>(page: (from: number, to: number) => Page<T>): Promise<T[]> => {
      const rows: T[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await page(from, from + PAGE - 1);
        if (error || !data) throw new Error("Nie udało się przygotować danych. Spróbuj ponownie.");
        rows.push(...data);
        if (data.length < PAGE) return rows;
      }
    };
    const [profile, imports, recipes, photos, days] = await Promise.all([
      all((a, b) => supabase.from("profiles").select("*").eq("id", userId).order("id").range(a, b)),
      all((a, b) => supabase.from("recipe_pdf_imports").select("*").eq("owner_id", userId).order("id").range(a, b)),
      all((a, b) => supabase.from("recipes").select("*").eq("owner_id", userId).order("id").range(a, b)),
      all((a, b) => supabase.from("recipe_photo_jobs").select("*").eq("owner_id", userId).order("id").range(a, b)),
      all((a, b) => supabase.from("daily_journals").select("*").eq("owner_id", userId).order("day").range(a, b)),
    ]);
    return { profile: profile[0] ?? null, imports, recipes, photos, days };
  });

/** Permanent. Photos go first: the database refuses to delete an account that still has any. */
export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await removePhotoFolder(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("delete_account");
    if (error) {
      console.error("Account deletion failed", { code: error.code });
      throw new Error("Nie udało się usunąć konta. Spróbuj ponownie.");
    }
    return { deleted: true };
  });
