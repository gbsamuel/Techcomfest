import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function recordPhq4Scores(gad2: number, phq2: number, outcome?: "lanjut" | "tidak_menonjol") {
  if (![gad2, phq2].every((score) => Number.isInteger(score) && score >= 0 && score <= 6)) {
    return "invalid_score";
  }
  const supabase = await createSupabaseServerClient(true);
  if (!supabase || !(await supabase.auth.getClaims()).data?.claims.sub) return "unauthenticated";
  const scores = { p_gad2_score: gad2, p_phq2_score: phq2 };
  const { data, error } = await supabase.rpc("record_phq4", outcome === undefined ? scores : { ...scores, p_outcome: outcome });
  if (error) return "unavailable";
  if (data === "saved" || data === "consent_required" || data === "too_soon" || data === "invalid_outcome") return data;
  return "unavailable";
}
