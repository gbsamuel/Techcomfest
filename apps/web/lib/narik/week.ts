import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dateKey, dayStart, shiftDay } from "@/lib/jadwal/planner";
import { shiftDuration, type ShiftWithBreaks } from "./duration";

export async function readWeekWork(client: SupabaseClient, userId: string, now: Date) {
  const today = dateKey(now);
  const weekday = new Date(today + "T00:00:00Z").getUTCDay();
  const monday = shiftDay(today, -((weekday + 6) % 7));
  const start = dayStart(monday);
  const { data: shifts } = await client.from("shifts").select("started_at,ended_at,breaks(started_at,ended_at)")
    .eq("user_id", userId).lt("started_at", now.toISOString())
    .or(`ended_at.is.null,ended_at.gt.${start.toISOString()}`).returns<ShiftWithBreaks[]>();
  if (!shifts) return null;

  const hours = Array.from({ length: 7 }, (_, index) => {
    const from = dayStart(shiftDay(monday, index)).getTime();
    const to = Math.min(now.getTime(), dayStart(shiftDay(monday, index + 1)).getTime());
    return to <= from ? 0 : shifts.reduce((total, shift) => total + shiftDuration(shift, from, to).workMs, 0) / 3_600_000;
  });
  return { hours, active: shifts.some(shift => !shift.ended_at) };
}
