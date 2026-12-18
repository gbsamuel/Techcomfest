"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const shiftActions = ["start", "pause", "resume", "finish"];

export async function changeShift(
  shiftId: string | null,
  revision: number | null,
  formData: FormData,
) {
  const supabase = await createSupabaseServerClient(true);
  const session = await supabase?.auth.getClaims();

  if (!supabase || !session?.data?.claims.sub) {
    redirect("/masuk");
  }

  const action = formData.get("shift_action");
  if (typeof action !== "string" || !shiftActions.includes(action)) {
    redirect("/narik?status=gagal");
  }

  const { data, error } = await supabase.rpc("transition_shift", {
    p_action: action,
    p_shift_id: shiftId,
    p_revision: revision,
  });

  if (error) {
    redirect("/narik?status=gagal");
  }
  if (!data) {
    redirect("/narik?status=berubah");
  }
  redirect(action === "pause" ? "/istirahat" : action === "finish" ? "/pulang" : "/narik");
}
