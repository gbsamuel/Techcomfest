"use server";

import { dateKey } from "@/lib/jadwal/planner";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const triggers = new Set([
  "order_sepi", "akun_anyep", "cemas_nunggu_order", "pelanggan_marah", "macet_hujan",
  "target_belum_tercapai", "utang", "keluarga", "badan_sakit",
]);

export async function saveCopingChoice(trigger: string, step: string) {
  if (!triggers.has(trigger) || !/^[a-z0-9_-]{1,50}$/.test(step)) return false;
  const client = await createSupabaseServerClient(true);
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) return false;
  const { error } = await client.from("coping_choices").insert({
    user_id: userId,
    date: dateKey(new Date()),
    trigger,
    step_id: step,
  });
  return !error;
}
