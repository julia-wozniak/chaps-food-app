import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { collectFalPhoto, FalPhotoError } from "./fal-photo.server";
import { PHOTO_BUCKET } from "./recipe-photo";

export type OrderedPhoto = { id: string; import_id: string; provider_request_id: string };

/** Marks a photo that will not come, so the person can order it again. */
export async function failPhoto(supabase: SupabaseClient<Database>, owner: string, id: string, message: string) {
  await supabase.from("recipe_photo_jobs").update({ status: "failed", error_message: message })
    .eq("id", id).eq("owner_id", owner).eq("status", "processing");
}

/** True when the photo is settled: saved for approval, or given up. */
async function collectOne(supabase: SupabaseClient<Database>, owner: string, job: OrderedPhoto, key: string) {
  try {
    const bytes = await collectFalPhoto(job.provider_request_id, key);
    if (!bytes) return false;
    const path = `${owner}/${job.import_id}/${job.id}.jpg`;
    const { error } = await supabase.storage.from(PHOTO_BUCKET)
      .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
    // Another visit may have saved the same photo a moment ago.
    if (error && !/exists|duplicate/i.test(error.message)) return false;
    const { error: saveError } = await supabase.from("recipe_photo_jobs")
      .update({ status: "ready", storage_path: path })
      .eq("id", job.id).eq("owner_id", owner).eq("status", "processing");
    if (saveError) return false;
    // If the meal plan was deleted meanwhile, its private photo must not stay behind.
    const { data: row, error: checkError } = await supabase.from("recipe_photo_jobs")
      .select("storage_path").eq("id", job.id).eq("owner_id", owner).maybeSingle();
    if (!checkError && row?.storage_path !== path) await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return true;
  } catch (error) {
    if (!(error instanceof FalPhotoError)) return false;
    console.error("Recipe photo failed", { jobId: job.id });
    await failPhoto(supabase, owner, job.id, error.message);
    return true;
  }
}

/** Collects ordered photos until all are settled or the time is up; asks once when `forMs` is 0. */
export async function collectPhotos(
  supabase: SupabaseClient<Database>, owner: string, jobs: OrderedPhoto[], key: string, forMs = 0, pauseMs = 3000,
) {
  const end = Date.now() + forMs;
  let left = jobs;
  while (left.length) {
    const next: OrderedPhoto[] = [];
    for (let i = 0; i < left.length; i += 5) {
      const group = left.slice(i, i + 5);
      const settled = await Promise.all(group.map((job) => collectOne(supabase, owner, job, key)));
      next.push(...group.filter((_, j) => !settled[j]));
    }
    left = next;
    if (!left.length || Date.now() + pauseMs >= end) break;
    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }
  return left.length;
}
