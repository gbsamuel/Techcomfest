import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { CheckIn } from "./fields";

const basicColumns = "checkin_date,sleep_hours,sleepiness,mood";
const expandedFields = ["scale_version", "wake_time", "previous_day_load", "triggers"];
const expandedColumns = basicColumns + "," + expandedFields.join(",");
type BasicCheckIn = Pick<CheckIn, "checkin_date" | "sleep_hours" | "sleepiness" | "mood">;

export function isMissingCheckInColumns(error: PostgrestError | null) {
  return !!error && ["42703", "PGRST204"].includes(error.code)
    && expandedFields.some((field) => new RegExp(`\\b${field}\\b`).test(error.message));
}

function expandBasicCheckIn(entry: BasicCheckIn): CheckIn {
  return { ...entry, scale_version: 1, wake_time: null, previous_day_load: null, triggers: [] };
}

export async function readTodayCheckIn(supabase: SupabaseClient, userId: string, today: string) {
  const checkIn = (columns: string) => supabase.from("checkins").select(columns)
    .eq("user_id", userId).eq("checkin_date", today);
  const current = await checkIn(expandedColumns).maybeSingle<CheckIn>();
  if (!isMissingCheckInColumns(current.error)) {
    return { data: current.data, error: current.error, basicSchema: false };
  }

  const basic = await checkIn(basicColumns).maybeSingle<BasicCheckIn>();
  return { data: basic.data && expandBasicCheckIn(basic.data), error: basic.error, basicSchema: true };
}

export async function readCheckInHistory(supabase: SupabaseClient, userId: string, before: string, basicSchema: boolean) {
  const history = (columns: string) => supabase.from("checkins").select(columns).eq("user_id", userId)
    .lt("checkin_date", before).order("checkin_date", { ascending: false }).limit(15);
  if (!basicSchema) return history(expandedColumns).returns<CheckIn[]>();

  const basic = await history(basicColumns).returns<BasicCheckIn[]>();
  return { data: basic.data?.map(expandBasicCheckIn) ?? null, error: basic.error };
}
