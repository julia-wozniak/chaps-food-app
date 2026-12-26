import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { PHOTO_BUCKET } from "./recipe-photo";

const PAGE = 100;

/** Deletes every file under a folder ("<user>" or "<user>/<import>"), including ones no row refers to. */
export async function removeFolder(supabase: SupabaseClient<Database>, folder: string, bucketId = PHOTO_BUCKET): Promise<void> {
  const bucket = supabase.storage.from(bucketId);
  const files: string[] = [];
  const folders: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(folder, { limit: PAGE, offset });
    if (error) throw new Error("Nie udało się usunąć plików. Spróbuj ponownie.");
    // Storage lists folders as entries without an id.
    for (const entry of data) (entry.id ? files : folders).push(`${folder}/${entry.name}`);
    if (data.length < PAGE) break;
  }
  for (const child of folders) await removeFolder(supabase, child, bucketId);
  for (let i = 0; i < files.length; i += PAGE) {
    const { error } = await bucket.remove(files.slice(i, i + PAGE));
    if (error) throw new Error("Nie udało się usunąć plików. Spróbuj ponownie.");
  }
}
