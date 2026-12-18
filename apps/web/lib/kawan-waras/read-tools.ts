import "server-only";
import { dateInJakarta, legacyMoods, moods } from "@/app/(app)/cek-waras/fields";
import { shiftDuration, type ShiftWithBreaks } from "@/lib/narik/duration";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type DateRange = { from: string; to: string };

type ToolResult<T> = { ok: true; data: T } | {
  ok: false; error: "invalid_range" | "unauthenticated" | "unavailable";
};

type Summary = DateRange & { sessions: number; workMinutes: number | null; restMinutes: number | null };
type CheckInTrend = { checkin_date: string; sleep_hours: number; mood: string };
type Trends = DateRange & {
  daysLogged: number;
  averageSleepHours: number | null;
  days: { date: string; sleepHours: number; mood: string | null }[];
};

const dayMs = 86_400_000;
const pageSize = 100;
const moodLabels: Record<string, string> = { ...legacyMoods, ...moods };

function jakartaMidnight(date: unknown) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const value = Date.parse(date + "T00:00:00+07:00");
  return Number.isFinite(value) && dateInJakarta(new Date(value)) === date ? value : NaN;
}

async function readContext(range: DateRange) {
  const now = new Date();
  const start = jakartaMidnight(range?.from);
  const lastDay = jakartaMidnight(range?.to);
  if (!Number.isFinite(start) || !Number.isFinite(lastDay) || start > lastDay
    || lastDay > now.getTime() || lastDay - start >= 31 * dayMs) {
    return { ok: false, error: "invalid_range" } as const;
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: "unavailable" } as const;
  const session = await supabase.auth.getClaims();
  const userId = session.data?.claims.sub;
  if (!userId) return { ok: false, error: "unauthenticated" } as const;

  return { ok: true, supabase, userId, start, end: Math.min(now.getTime(), lastDay + dayMs) } as const;
}

export async function getSummary(range: DateRange): Promise<ToolResult<Summary>> {
  const context = await readContext(range);
  if (!context.ok) return context;

  const { supabase, userId, start, end } = context;
  let sessions = 0;
  let workMs = 0;
  let restMs = 0;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("shifts")
      .select("started_at,ended_at,breaks(started_at,ended_at)")
      .eq("user_id", userId)
      .lt("started_at", new Date(end).toISOString())
      .or(`ended_at.is.null,ended_at.gt.${new Date(start).toISOString()}`)
      .order("started_at").order("id").range(offset, offset + pageSize - 1)
      .returns<ShiftWithBreaks[]>();
    if (error) return { ok: false, error: "unavailable" };

    for (const shift of data) {
      const duration = shiftDuration(shift, start, end);
      workMs += duration.workMs;
      restMs += duration.restMs;
    }
    sessions += data.length;
    if (data.length < pageSize) break;
  }

  return {
    ok: true,
    data: {
      from: range.from, to: range.to, sessions,
      workMinutes: sessions ? Math.round(workMs / 60_000) : null,
      restMinutes: sessions ? Math.round(restMs / 60_000) : null,
    },
  };
}

export async function getTrends(range: DateRange): Promise<ToolResult<Trends>> {
  const context = await readContext(range);
  if (!context.ok) return context;

  const { data, error } = await context.supabase.from("checkins")
    .select("checkin_date,sleep_hours,mood")
    .eq("user_id", context.userId).gte("checkin_date", range.from).lte("checkin_date", range.to)
    .order("checkin_date").returns<CheckInTrend[]>();
  if (error) return { ok: false, error: "unavailable" };

  const days = data.map((entry) => ({
    date: entry.checkin_date, sleepHours: Number(entry.sleep_hours),
    mood: Object.hasOwn(moodLabels, entry.mood) ? moodLabels[entry.mood] : null,
  }));
  const daysLogged = days.length;
  const totalSleepHours = days.reduce((total, day) => total + day.sleepHours, 0);
  return {
    ok: true,
    data: {
      from: range.from, to: range.to, daysLogged, days,
      averageSleepHours: daysLogged ? Math.round(totalSleepHours / daysLogged * 100) / 100 : null,
    },
  };
}
