"use server";

import { revalidatePath } from "next/cache";
import type { EyeMetrics, EyeFatigueLevel } from "@narik-waras/models";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dateInJakarta } from "../fields";

export async function saveReaction(
  date: string, device: string, median: number, lapses: number, attempts: number, falseStarts: number,
  eyes: { id: string; metrics: EyeMetrics; fatigueLevel: EyeFatigueLevel } | null,
): Promise<"saved" | "reaction-error" | "eye-error"> {
  const supabase = await createSupabaseServerClient(true);
  const session = await supabase?.auth.getClaims();
  const userId = session?.data?.claims.sub;
  if (!supabase || !userId || date !== dateInJakarta(new Date())) return "reaction-error";

  if (
    !["touch", "pointer"].includes(device) || ![median, lapses, attempts, falseStarts].every(Number.isInteger) ||
    median < 1 || median > 3000 || attempts < 1 || attempts > 180 ||
    lapses < 0 || lapses > attempts || falseStarts < 0 || falseStarts > 1000
  ) return "reaction-error";

  const { error } = await supabase.from("pvt_results").upsert({
    user_id: userId, checkin_date: date, device_type: device,
    median_ms: median, lapse_count: lapses, attempt_count: attempts, false_starts: falseStarts,
  }, { onConflict: "user_id,checkin_date,device_type" });
  if (error) return "reaction-error";

  const result = eyes ? await saveEyeMetrics(supabase, userId, date, eyes) : "saved";
  revalidatePath("/beranda");
  return result;
}

async function saveEyeMetrics(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
  userId: string,
  date: string,
  eyes: { id: string; metrics: EyeMetrics; fatigueLevel: EyeFatigueLevel },
): Promise<"saved" | "eye-error"> {
  const { data: checkIn, error: checkInError } = await supabase.from("checkins")
    .select("id").eq("user_id", userId).eq("checkin_date", date).single();
  if (checkInError || !checkIn) return "eye-error";

  const { id, metrics, fatigueLevel } = eyes;
  if (!metrics || typeof id !== "string") return "eye-error";
  const { error: eyeError } = await supabase.from("eye_metrics").upsert({
    id,
    user_id: userId,
    checkin_id: checkIn.id,
    quality: metrics.quality,
    source: metrics.source,
    duration_ms: metrics.durationMs,
    valid_ratio: metrics.validRatio,
    perclos: metrics.perclos,
    mean_closure: metrics.meanClosure,
    low_eyelid_ratio: metrics.lowEyelidRatio,
    droopy_ratio: metrics.droopyRatio,
    blink_count: metrics.blinkCount,
    blinks_per_minute: metrics.blinksPerMinute,
    mean_blink_ms: metrics.meanBlinkMs,
    long_blink_count: metrics.longBlinkCount,
    long_closure_count: metrics.longClosureCount,
    menyayu_ms: metrics.menyayuMs ?? null,
    yawn_count: metrics.yawnCount,
    nod_count: metrics.nodCount,
    effective_fps: metrics.effectiveFps,
    fatigue_level: fatigueLevel,
  }, { onConflict: "id", ignoreDuplicates: true });
  return eyeError ? "eye-error" : "saved";
}
