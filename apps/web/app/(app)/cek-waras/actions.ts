"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingCheckInColumns, readTodayCheckIn } from "./data";
import { dateInJakarta, legacyMoods, legacySleepinessOptions, moods, sleepinessOptions, triggers } from "./fields";

export async function saveCheckIn(formData: FormData) {
  const supabase = await createSupabaseServerClient(true);
  const session = await supabase?.auth.getClaims();
  const userId = session?.data?.claims.sub;

  if (!supabase || !userId) {
    redirect("/masuk");
  }

  const sleepInput = formData.get("sleep_hours");
  const sleepHours = typeof sleepInput === "string" && sleepInput.trim() !== ""
    ? Number(sleepInput)
    : NaN;
  const sleepiness = formData.get("sleepiness");
  const mood = formData.get("mood");
  const scaleVersion = formData.get("scale_version");
  const basicSchema = scaleVersion === "1";
  const kantukOptions = basicSchema ? legacySleepinessOptions : sleepinessOptions;
  const moodOptions = basicSchema ? legacyMoods : moods;
  const wakeTime = formData.get("wake_time") || null;
  const previousDayLoad = formData.get("previous_day_load") || null;
  const selectedTriggers = [...new Set(formData.getAll("triggers"))];
  const now = new Date();
  const today = dateInJakarta(now);

  if (formData.get("checkin_date") !== today) {
    redirect("/cek-waras?status=hari-berganti");
  }

  if (
    (scaleVersion !== "1" && scaleVersion !== "2") ||
    !Number.isInteger(sleepHours * 2) || sleepHours < 0 || sleepHours > 24 ||
    !kantukOptions.some(([value]) => String(value) === sleepiness) ||
    typeof mood !== "string" || !Object.hasOwn(moodOptions, mood) ||
    (basicSchema && (wakeTime !== null || previousDayLoad !== null || selectedTriggers.length > 0)) ||
    (wakeTime !== null && (typeof wakeTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(wakeTime))) ||
    (previousDayLoad !== null && previousDayLoad !== "ringan" && previousDayLoad !== "berat") ||
    selectedTriggers.some((value) => typeof value !== "string" || !Object.hasOwn(triggers, value)) ||
    formData.get("health_consent") !== "yes"
  ) {
    redirect("/cek-waras?ubah=1&status=isian");
  }

  if (basicSchema) {
    const current = await readTodayCheckIn(supabase, userId, today);
    if (current.error) {
      console.error("Gagal memeriksa skema Cek Waras", current.error.code);
      redirect("/cek-waras?ubah=1&status=gagal");
    }
    if (!current.basicSchema) redirect("/cek-waras?ubah=1&status=skala-berubah");
  }

  const basicEntry = {
    user_id: userId,
    checkin_date: today,
    sleep_hours: sleepHours,
    sleepiness: Number(sleepiness),
    mood,
    health_consent_at: now.toISOString(),
  };
  const entry = basicSchema ? basicEntry : {
    ...basicEntry,
    scale_version: 2,
    wake_time: wakeTime,
    previous_day_load: previousDayLoad,
    triggers: selectedTriggers,
  };
  const { error } = await supabase.from("checkins").upsert(entry, { onConflict: "user_id,checkin_date" });

  if (error) {
    if (isMissingCheckInColumns(error)) redirect("/cek-waras?ubah=1&status=skala-berubah");
    if (error.code === "P0001" && error.message === "Health storage consent revoked") {
      redirect("/cek-waras?ubah=1&status=persetujuan");
    }
    console.error("Gagal menyimpan Cek Waras", error.code);
    redirect("/cek-waras?ubah=1&status=gagal");
  }

  revalidatePath("/beranda");
  redirect(sleepHours < 6 || Number(sleepiness) >= (basicSchema ? 3 : 6) ? "/tes-reaksi" : "/beranda");
}
