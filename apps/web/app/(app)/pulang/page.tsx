import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { shiftDuration } from "@/lib/narik/duration";
import { dateInJakarta } from "../cek-waras/fields";
import { readTodayCheckIn } from "../cek-waras/data";
import { getIndicators } from "../cek-waras/indicators";
import { CloseScreen } from "./close-screen";

function duration(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  return `${Math.floor(minutes / 60)} j ${minutes % 60} m`;
}

async function ClosingSummary() {
  const client = await createSupabaseServerClient();
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) redirect("/masuk");
  const now = new Date();
  const [shift, profile, checkIn] = await Promise.all([
    client.from("shifts").select("started_at,ended_at,breaks(started_at,ended_at)").eq("user_id", userId)
      .not("ended_at", "is", null).order("ended_at", { ascending: false }).limit(1).maybeSingle(),
    client.from("driver_settings").select("departure_time").eq("user_id", userId).maybeSingle(),
    readTodayCheckIn(client, userId, dateInJakarta(now)),
  ]);
  const totals = shift.data?.ended_at
    ? shiftDuration(shift.data, Date.parse(shift.data.started_at), Date.parse(shift.data.ended_at))
    : null;
  const [energy, mood] = checkIn.data ? getIndicators(checkIn.data) : [];
  return <CloseScreen
    work={totals ? duration(totals.workMs) : "Belum ada sesi"}
    rest={totals ? duration(totals.restMs) : "–"}
    energy={energy?.label ?? "–"}
    mood={mood?.label ?? "–"}
    departure={profile.data?.departure_time?.slice(0, 5) ?? null}
  />;
}

export default function PulangPage() {
  return <Suspense fallback={<p role="status" className="p-6">Memuat rekap pulang…</p>}><ClosingSummary /></Suspense>;
}
