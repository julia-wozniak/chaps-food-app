import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export type AiUsageKind = "import" | "photo";

/** Shown in the interface. The enforced values live in claim_ai_usage (migration 0010). */
export const DAILY_AI_LIMITS: Record<AiUsageKind, number> = { import: 3, photo: 40 };

/** The day's limit is used up; the message says whose. */
export class AiLimitError extends Error {}

/** Counts one paid AI call. Throws, so nothing is sent to AI, unless the database allows it. */
export async function claimAiUsage(supabase: SupabaseClient<Database>, kind: AiUsageKind) {
  const { data, error } = await supabase.rpc("claim_ai_usage", { p_kind: kind });
  if (error) {
    console.error("AI usage check failed", { kind, code: error.code });
    throw new Error("Nie udało się sprawdzić dziennego limitu AI. Spróbuj później.");
  }
  if (data === "ok") return;
  if (data === "user_limit")
    throw new AiLimitError(
      kind === "import"
        ? `Dzienny limit odczytów PDF (${DAILY_AI_LIMITS.import}) został wykorzystany. Spróbuj jutro.`
        : `Dzienny limit zdjęć AI (${DAILY_AI_LIMITS.photo}) został wykorzystany. Spróbuj jutro.`,
    );
  throw new AiLimitError("CHAPS osiągnął dzienny limit AI dla wszystkich kont. Spróbuj jutro.");
}
