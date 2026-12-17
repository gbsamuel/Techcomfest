import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PikiranPrediction } from "@narik-waras/models";
import type { Break, Checkin, DriverSettings, Shift } from "@narik-waras/shared";
import { calculatePlanner, dateKey, dayStart, shiftDay } from "./planner";

type SettingsRow = {
  user_id: string;
  apps: string[];
  daily_limit_hours: number | null;
  usual_start_hour: number | null;
  quiet_hours: number[];
  chronotype: DriverSettings["chronotype"];
  updated_at: string;
};

type CheckinRow = {
  id: string;
  user_id: string;
  at: string;
  kss: Checkin["kss"];
  mood: Checkin["mood"];
  sleep_start: string | null;
  sleep_end: string | null;
  sleep_source: Checkin["sleepSource"];
  sleep_hours: number;
  yesterday: Checkin["yesterday"];
  triggers: Checkin["triggers"];
};

type ShiftRow = {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  ended_at_source: Shift["endedAtSource"];
  breaks: { id: string; shift_id: string; started_at: string; ended_at: string | null; kss: number | null; source: Break["source"] }[];
};

export async function readPlannerHistory(client: SupabaseClient, userId: string, now: Date) {
  const consent = await client.from("consents").select("granted").eq("user_id", userId).eq("purpose", "health").maybeSingle();
  if (consent.error) throw consent.error;
  if (!consent.data?.granted) return null;

  const today = dateKey(now);
  const from = shiftDay(today, -28);
  const fromIso = dayStart(from).toISOString();
  const [profile, checkinRows] = await Promise.all([
    client.from("model_driver_settings").select("user_id,apps,daily_limit_hours,usual_start_hour,quiet_hours,chronotype,updated_at")
      .eq("user_id", userId).maybeSingle<SettingsRow>(),
    client.from("model_checkins").select("id,user_id,at,kss,mood,sleep_start,sleep_end,sleep_source,sleep_hours,yesterday,triggers")
      .eq("user_id", userId).gte("checkin_date", from).lte("checkin_date", today).returns<CheckinRow[]>(),
  ]);
  if (profile.error || checkinRows.error) throw profile.error ?? checkinRows.error;

  const shifts: Shift[] = [];
  const breaks: Break[] = [];
  const pageSize = 250;
  for (let offset = 0; ; offset += pageSize) {
    const page = await client.from("shifts")
      .select("id,user_id,started_at,ended_at,ended_at_source,breaks(id,shift_id,started_at,ended_at,kss,source)")
      .eq("user_id", userId).gte("started_at", fromIso).lte("started_at", now.toISOString())
      .order("started_at").order("id").range(offset, offset + pageSize - 1).returns<ShiftRow[]>();
    if (page.error) throw page.error;
    for (const row of page.data) {
      shifts.push({ id: row.id, userId: row.user_id, startedAt: row.started_at, endedAt: row.ended_at, endedAtSource: row.ended_at_source });
      for (const pause of row.breaks) {
        breaks.push({ id: pause.id, shiftId: pause.shift_id, startedAt: pause.started_at,
          endedAt: pause.ended_at, kss: pause.kss, source: pause.source });
      }
    }
    if (page.data.length < pageSize) break;
  }

  const p = profile.data;
  const settings: DriverSettings | null = p && p.usual_start_hour !== null ? {
    userId: p.user_id, apps: p.apps, dailyLimitHours: p.daily_limit_hours, usualStartHour: p.usual_start_hour,
    quietHours: p.quiet_hours, chronotype: p.chronotype, updatedAt: p.updated_at,
  } : null;
  const checkins: Checkin[] = checkinRows.data!.map((c) => ({
    id: c.id, userId: c.user_id, at: c.at, kss: c.kss, mood: c.mood, sleepStart: c.sleep_start,
    sleepEnd: c.sleep_end, sleepSource: c.sleep_source, sleepHours: c.sleep_hours, yesterday: c.yesterday,
    triggers: c.triggers,
  }));
  return { settings, checkins, shifts, breaks };
}

export async function writePlannerResult(
  client: SupabaseClient, userId: string, date: string, generatedAt: Date,
  result: Pick<ReturnType<typeof calculatePlanner>, "plan" | "prediction" | "pikiran" | "high">,
  expectedUpdate?: string,
) {
  const { plan, prediction, pikiran, high } = result;
  const { data, error } = await client.rpc("save_jadwal_waras", {
    p_user_id: userId,
    p_date: date,
    p_generated_at: generatedAt.toISOString(),
    p_plan: plan ? {
      blocks: plan.blocks.map(({ start, end, ...block }) => ({ ...block, start: start.toISOString(), end: end.toISOString() })),
      reasons: expectedUpdate ? [] : plan.reasons,
      cap_hours: plan.capHours, pikiran, prediksi_pikiran_tinggi: high,
    } : null,
    p_prediction: prediction ? {
      level: prediction.level, probability: prediction.probability, method: prediction.method, factors: prediction.factors,
    } : null,
    p_expected_update: expectedUpdate ?? null,
  });
  if (error) throw error;
  return data === true;
}

export type StoredPlan = {
  date: string;
  blocks: { kind: "narik" | "istirahat" | "tidur"; start: string; end: string }[];
  source: "auto" | "edited";
  updated_at: string;
};

export type StoredPrediction = Pick<PikiranPrediction, "level" | "method" | "factors"> & { for_date: string };

export async function readPlannerResults(client: SupabaseClient, userId: string, from: string, to: string) {
  const [plans, predictions, consent] = await Promise.all([
    client.from("plans").select("date,blocks,source,updated_at").eq("user_id", userId)
      .gte("date", from).lte("date", to).returns<StoredPlan[]>(),
    client.from("pikiran_predictions").select("for_date,level,method,factors").eq("user_id", userId)
      .gte("for_date", from).lte("for_date", to).returns<StoredPrediction[]>(),
    client.from("consents").select("granted").eq("user_id", userId).eq("purpose", "health").maybeSingle(),
  ]);
  if (plans.error || predictions.error || consent.error) throw plans.error ?? predictions.error ?? consent.error;
  return { plans: plans.data!, predictions: predictions.data!, consent: consent.data?.granted === true };
}
