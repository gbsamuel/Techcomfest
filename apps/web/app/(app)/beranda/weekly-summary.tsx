import type { SupabaseClient } from "@supabase/supabase-js";
import { dateInJakarta } from "@/app/(app)/cek-waras/fields";
import { shiftDuration, type ShiftWithBreaks } from "@/lib/narik/duration";

const dayMs = 86_400_000;
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export async function WeeklySummary({ supabase, userId, today }: { supabase: SupabaseClient; userId: string; today: string }) {
  const monday = new Date(today + "T00:00:00+07:00");
  if (new Date(today + "T00:00:00Z").getUTCDay() !== 1) return null;

  const previousMonday = new Date(monday.getTime() - 7 * dayMs);
  const [checkIns, shifts] = await Promise.all([
    supabase.from("checkins").select("sleep_hours")
      .eq("user_id", userId).gte("checkin_date", dateInJakarta(previousMonday)).lt("checkin_date", today),
    supabase.from("shifts").select("started_at,ended_at,breaks(started_at,ended_at)")
      .eq("user_id", userId).lt("started_at", monday.toISOString()).gt("ended_at", previousMonday.toISOString())
      .returns<ShiftWithBreaks[]>(),
  ]);

  if (checkIns.error || shifts.error) {
    return <p role="status" className="mt-4 text-sm">Ringkasan pekan belum bisa dimuat.</p>;
  }

  const entries = checkIns.data;
  const workMs = shifts.data.reduce((total, shift) =>
    total + shiftDuration(shift, previousMonday.getTime(), monday.getTime()).workMs, 0);

  if (!entries.length && !shifts.data.length) return null;
  const sleep = entries.length
    ? number.format(entries.reduce((sum, entry) => sum + Number(entry.sleep_hours), 0) / entries.length) + " jam"
    : "Belum ada catatan";

  return (
    <section aria-labelledby="weekly-summary" className="mt-5 rounded-xl border border-emerald-950/10 bg-white p-3">
      <h3 id="weekly-summary" className="font-semibold">Ringkasan pekan lalu</h3>
      <dl className="mt-2 grid gap-2 text-sm">
        <div><dt>Cek Waras</dt><dd className="font-semibold">{entries.length} dari 7 hari</dd></div>
        <div><dt>Rata-rata tidur tercatat</dt><dd className="font-semibold">{sleep}</dd></div>
        <div><dt>Durasi dari sesi narik yang selesai</dt><dd className="font-semibold">{number.format(workMs / 3_600_000)} jam</dd></div>
      </dl>
    </section>
  );
}
