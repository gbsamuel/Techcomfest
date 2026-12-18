"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { readPlannerHistory, writePlannerResult } from "@/lib/jadwal/data";
import { calculatePlanner, dateKey, shiftDay, shiftPlan } from "@/lib/jadwal/planner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function updateSchedule(formData: FormData) {
  const client = await createSupabaseServerClient(true);
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) redirect("/masuk");

  const now = new Date();
  const today = dateKey(now);
  const date = formData.get("date");
  if (date !== today && date !== shiftDay(today, 1)) redirect("/jadwal?status=tanggal");
  const returnTo = date === today ? "/jadwal?hari=ini&" : "/jadwal?";
  const version = formData.get("version");
  const isEdit = version !== null;
  const isRefresh = formData.get("mode") === "refresh";
  const admin = createSupabaseAdminClient();
  if (!admin) redirect(returnTo + "status=belum-aktif");

  let status: string;
  try {
    const history = await readPlannerHistory(client, userId, now);
    if (!history) {
      status = "persetujuan";
    } else {
      const result = calculatePlanner(history, date, now);
      const offset = formData.get("offset");
      if (!isEdit) {
        status = "jam-berangkat";
        if (result.plan || result.prediction) {
          const saved = await writePlannerResult(admin, userId, date, now, result);
          if (!saved) status = "persetujuan";
          else {
            revalidatePath("/jadwal");
            revalidatePath("/beranda");
            if (result.plan) {
              status = "tersimpan";
              if (isRefresh) {
                const current = await client.from("plans").select("source,created_at")
                  .eq("user_id", userId).eq("date", date).single();
                if (current.error) throw current.error;
                const wasUpdated = current.data.source === "auto" &&
                  Date.parse(current.data.created_at) === now.getTime();
                status = wasUpdated ? "diperbarui" : "berubah";
              }
            }
          }
        }
      } else {
        const validVersion = typeof version === "string" && Number.isFinite(Date.parse(version));
        const edited = result.plan && result.earliestStart && typeof offset === "string" && /^-?\d{1,3}$/.test(offset)
          ? shiftPlan(result.plan, Number(offset), result.earliestStart) : null;
        if (!edited || !validVersion) status = "pergeseran";
        else {
          const saved = await writePlannerResult(admin, userId, date, now, { ...result, plan: edited }, version);
          status = saved ? "tersimpan" : "berubah";
          revalidatePath("/jadwal");
          revalidatePath("/beranda");
        }
      }
    }
  } catch {
    status = "gagal";
  }
  redirect(returnTo + "status=" + status);
}
