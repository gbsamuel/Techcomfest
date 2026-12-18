import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dateInJakarta } from "../fields";
import { ReactionTest } from "./reaction-test";

async function TestContent() {
  const supabase = await createSupabaseServerClient();
  const session = await supabase?.auth.getClaims();
  const userId = session?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

  const today = dateInJakarta(new Date());
  const recentResults = (device: string) => supabase.from("pvt_results").select("checkin_date")
    .eq("user_id", userId).eq("device_type", device).lte("checkin_date", today)
    .order("checkin_date", { ascending: false }).limit(7);

  const [checkIn, touch, pointer] = await Promise.all([
    supabase.from("checkins").select("checkin_date").eq("user_id", userId).eq("checkin_date", today).maybeSingle(),
    recentResults("touch"),
    recentResults("pointer"),
  ]);

  if (checkIn.error) return <p role="alert">Data Cek Waras belum bisa dimuat. Coba muat ulang.</p>;
  if (!checkIn.data) return <ReactionTest date={today} progress={null} needsCheckIn />;

  if (touch.error || pointer.error) {
    const errors = [touch.error, pointer.error].filter((error) => error !== null);
    if (errors.every(({ code }) => code === "PGRST205" || code === "42P01")) {
      return <ReactionTest date={today} progress={null} />;
    }
    return <p role="alert">Data Tes Reaksi belum bisa dimuat. Coba muat ulang.</p>;
  }

  return <ReactionTest date={today} progress={{
    touch: { days: touch.data.length, doneToday: touch.data[0]?.checkin_date === today },
    pointer: { days: pointer.data.length, doneToday: pointer.data[0]?.checkin_date === today },
  }} />;
}

export default function ReactionTestPage() {
  return <Suspense fallback={<p className="p-6" role="status">Memuat Tes Reaksi.</p>}><TestContent /></Suspense>;
}
