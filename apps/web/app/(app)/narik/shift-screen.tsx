import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { readPlannerResults } from "@/lib/jadwal/data";
import { dateInJakarta } from "../cek-waras/fields";
import { RideScreen } from "./ride-screen";

async function ShiftPanel({ searchParams }: Pick<PageProps<"/narik">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const session = await supabase?.auth.getClaims();
  const userId = session?.data?.claims.sub;

  if (!supabase || !userId) {
    redirect("/masuk");
  }

  const now = new Date();
  const today = dateInJakarta(now);
  const [{ data: shift, error }, { status }, plans] = await Promise.all([
    supabase.from("shifts").select("id,started_at,ended_at,revision,breaks(started_at,ended_at)")
      .eq("user_id", userId).order("started_at", { ascending: false })
      .order("id", { ascending: false }).limit(1).maybeSingle(),
    searchParams,
    readPlannerResults(supabase, userId, today, today).catch(() => null),
  ]);
  if (error) {
    return <p role="alert">Sesi narik belum bisa dimuat. Coba muat ulang halaman.</p>;
  }

  const active = Boolean(shift && !shift.ended_at);
  const paused = active && Boolean(shift?.breaks.some((entry) => !entry.ended_at));
  const asOf = shift?.ended_at ? Date.parse(shift.ended_at) : now.getTime();
  const breakMs = shift?.breaks.reduce((total, entry) => total + Math.max(0,
    (entry.ended_at ? Date.parse(entry.ended_at) : asOf) - Date.parse(entry.started_at),
  ), 0) ?? 0;
  const workMs = shift ? Math.max(0, asOf - Date.parse(shift.started_at) - breakMs) : 0;
  const lastRest = shift?.breaks.reduce((latest, entry) => entry.ended_at ? Math.max(latest, Date.parse(entry.ended_at)) : latest, Date.parse(shift.started_at));
  const pauseStart = shift?.breaks.find((entry) => !entry.ended_at)?.started_at;
  const uninterruptedMs = lastRest ? Math.max(0, (pauseStart ? Date.parse(pauseStart) : asOf) - lastRest) : 0;
  const plannedEnd = plans?.plans[0]?.blocks.filter((block) => block.kind === "narik").at(-1)?.end ?? null;
  return <RideScreen key={shift ? `${shift.id}:${shift.revision}` : "new"} shift={shift} status={status} asOf={asOf}
    workMs={workMs} uninterruptedMs={uninterruptedMs} paused={paused} plannedEnd={plannedEnd} />;
}

export function ShiftScreen({ searchParams }: Pick<PageProps<"/narik">, "searchParams">) {
  return <Suspense fallback={<p className="p-6" role="status">Memuat sesi narik.</p>}><ShiftPanel searchParams={searchParams} /></Suspense>;
}