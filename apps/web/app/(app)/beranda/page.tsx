import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dateInJakarta, describeCheckIn } from "../cek-waras/fields";
import { readTodayCheckIn } from "../cek-waras/data";
import { getIndicators } from "../cek-waras/indicators";
import { shiftDay } from "@/lib/jadwal/planner";
import { readPlannerResults } from "@/lib/jadwal/data";
import { readWeekWork } from "@/lib/narik/week";
import { Dashboard } from "./dashboard";

const timeLabel = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

async function DashboardContent() {
  const supabase = await createSupabaseServerClient();
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");
  const now = new Date();
  const today = dateInJakarta(now);
  const tomorrow = shiftDay(today, 1);
  const [checkIn, plans, week, reaction, eyes] = await Promise.all([
    readTodayCheckIn(supabase, userId, today),
    readPlannerResults(supabase, userId, today, tomorrow).catch(() => null),
    readWeekWork(supabase, userId, now),
    supabase.from("pvt_results").select("median_ms,lapse_count").eq("user_id", userId)
      .eq("checkin_date", today).not("device_type", "is", null).order("device_type").limit(1).maybeSingle(),
    supabase.from("eye_metrics").select("perclos,checkins!inner(checkin_date)").eq("user_id", userId)
      .eq("checkins.checkin_date", today).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const entries = checkIn.data;
  const [energy, mood] = entries ? getIndicators(entries) : [];
  const blocks = plans?.plans.find(plan => plan.date === today)?.blocks ?? [];
  const work = blocks.filter(block => block.kind === "narik");
  const nextWork = plans?.plans.find(plan => plan.date === tomorrow)?.blocks.filter(block => block.kind === "narik");
  const first = work.at(0)?.start;
  const last = work.at(-1)?.end;
  const rest = first && last
    ? blocks.find(block => block.kind === "istirahat" && block.start >= first && block.start < last)?.start
    : undefined;
  const tomorrowEnd = nextWork?.at(-1)?.end;
  return (
    <Dashboard
      date={new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long" }).format(now)}
      hour={(now.getUTCHours() + 7) % 24}
      today={today}
      checked={Boolean(entries)}
      active={week?.active ?? false}
      checkInError={Boolean(checkIn.error)}
      energy={energy ?? null}
      mood={mood ?? null}
      sleep={entries ? describeCheckIn(entries).sleep : null}
      test={reaction.data || eyes.data ? {
        medianMs: reaction.data?.median_ms ?? null,
        lapses: reaction.data?.lapse_count ?? null,
        perclos: eyes.data?.perclos ?? null,
      } : null}
      testLoadError={Boolean(reaction.error)}
      road={first && last ? {
        start: timeLabel.format(new Date(first)),
        rest: rest ? timeLabel.format(new Date(rest)) : "–",
        end: timeLabel.format(new Date(last)),
        position: Math.min(1, Math.max(0, (now.getTime() - Date.parse(first)) / (Date.parse(last) - Date.parse(first)))),
      } : null}
      tomorrowEnd={tomorrowEnd ? timeLabel.format(new Date(tomorrowEnd)) : null}
      hours={week?.hours ?? null}
    />
  );
}

export default function BerandaPage() {
  return <Suspense fallback={<p role="status" className="p-6">Memuat Beranda…</p>}><DashboardContent /></Suspense>;
}
