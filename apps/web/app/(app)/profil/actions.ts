"use server";

import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { consentOptions, rideApps } from "@/lib/profile/options";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function timeValue(value: FormDataEntryValue | null) {
  if (value === null || value === "") return null;
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;
}

export async function saveDriverSettings(form: FormData) {
  const supabase = await createSupabaseServerClient(true);
  if (!supabase || !(await supabase.auth.getClaims()).data?.claims.sub) redirect("/masuk");

  const apps = [...new Set(form.getAll("ride_apps"))];
  const hours = form.get("daily_limit_hours");
  const enteredMinutes = typeof hours === "string" ? Number(hours) * 60 : NaN;
  const limit = hours === "" ? null : Math.round(enteredMinutes);
  const departure = timeValue(form.get("departure_time"));
  const quietStart = timeValue(form.get("quiet_start"));
  const quietEnd = timeValue(form.get("quiet_end"));
  if (
    apps.some((app) => typeof app !== "string" || !Object.hasOwn(rideApps, app)) ||
    (limit !== null && (!Number.isFinite(limit) || Math.abs(enteredMinutes - limit) > 0.000001 || limit < 30 || limit > 1440)) ||
    departure === undefined || quietStart === undefined || quietEnd === undefined ||
    (quietStart === null) !== (quietEnd === null) || (quietStart !== null && quietStart === quietEnd)
  ) redirect("/profil?status=isian");

  const { error } = await supabase.rpc("save_driver_settings", {
    p_ride_apps: apps, p_daily_limit_minutes: limit, p_departure_time: departure,
    p_quiet_start: quietStart, p_quiet_end: quietEnd,
  });
  redirect(error ? "/profil?status=gagal" : "/profil?status=pengaturan");
}

export async function saveConsents(form: FormData) {
  const supabase = await createSupabaseServerClient(true);
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

  const now = new Date().toISOString();
  const { error } = await supabase.from("consents").upsert(
    Object.keys(consentOptions).map((purpose) => ({
      user_id: userId, purpose, granted: form.get(purpose) === "yes", updated_at: now,
    })),
    { onConflict: "user_id,purpose" },
  );
  redirect(error ? "/profil?status=gagal" : "/profil?status=persetujuan");
}

export async function deleteOwnAccount(form: FormData) {
  const supabase = await createSupabaseServerClient(true);
  const config = getSupabaseConfig();
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabase || !config || !secret) redirect("/profil?status=hapus-belum-aktif");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) redirect("/masuk");
  const password = form.get("password");
  if (typeof password !== "string" || !password || form.get("confirm") !== "yes") {
    redirect("/profil?status=konfirmasi-hapus");
  }

  const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
  const verifier = createClient(config.url, config.publishableKey, { auth });
  const verified = await verifier.auth.signInWithPassword({ email: user.email, password });
  if (verified.error || verified.data.user.id !== user.id) redirect("/profil?status=sandi");

  const admin = createClient(config.url, secret, { auth });
  const { error } = await admin.auth.admin.deleteUser(user.id, false);
  if (error) {
    await verifier.auth.signOut({ scope: "local" });
    redirect("/profil?status=hapus-gagal");
  }
  await supabase.auth.signOut({ scope: "local" });
  redirect("/masuk?status=akun-dihapus");
}
