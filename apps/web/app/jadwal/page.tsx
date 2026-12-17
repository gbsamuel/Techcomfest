import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FACTOR_TEXT } from "@narik-waras/models";
import { readPlannerResults } from "@/lib/jadwal/data";
import { dateKey, dayStart, shiftDay } from "@/lib/jadwal/planner";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateSchedule } from "./actions";

const notices: Record<string, string> = {
  tersimpan: "Jadwal dan perkiraan yang tersedia sudah disimpan.",
  "belum-aktif": "Penyimpanan jadwal belum diaktifkan di server.",
  "jam-berangkat": "Isi jam berangkat di Profil untuk membuat jadwal.",
  persetujuan: "Aktifkan persetujuan data kesehatan di Profil untuk membuat jadwal dari riwayatmu.",
  tanggal: "Tanggal sudah berganti. Pilih jadwal hari ini atau besok.",
  pergeseran: "Jam tersebut tidak bisa disimpan karena jadwal akan keluar dari rentang yang diperbolehkan. Coba pergeseran lain.",
  berubah: "Jadwal sudah diperbarui. Periksa versi terbaru sebelum menggeser lagi.",
  gagal: "Jadwal belum bisa disimpan. Coba lagi.",
};

const panel = "rounded-2xl border border-emerald-950/15 bg-white p-5 shadow-sm sm:p-6";
const button = "rounded-lg bg-teal-900 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2";
const dayLabel = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" });
const timeLabel = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const blockLabels = { narik: "Narik", istirahat: "Istirahat", tidur: "Tidur" } as const;

function displayTime(iso: string, day: string) {
  const at = new Date(iso);
  const time = timeLabel.format(at);
  return dateKey(at) === day ? time : `${time} (${dayLabel.format(at)})`;
}

async function ScheduleContent({ searchParams }: Pick<PageProps<"/jadwal">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

  const today = dateKey(new Date());
  const tomorrow = shiftDay(today, 1);
  const { status } = await searchParams;
  const notice = typeof status === "string" && Object.hasOwn(notices, status) ? notices[status] : null;
  const results = await readPlannerResults(supabase, userId, today, tomorrow).catch(() => null);
  if (!results) return <p role="alert" className={panel}>Jadwal belum bisa dimuat. Coba lagi.</p>;

  return (
    <>
      {notice && <p role="status" className={panel}>{notice}</p>}
      {!results.consent && (
        <p className={panel}>Untuk membuat jadwal dari riwayatmu, aktifkan persetujuan data kesehatan di <Link className="underline" href="/profil">Profil</Link>.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {[today, tomorrow].map((date) => {
          const plan = results.plans.find((entry) => entry.date === date);
          const prediction = results.predictions.find((entry) => entry.for_date === date);
          return (
            <section key={date} className={`${panel} flex flex-col gap-4`}>
              <header>
                <h2 className="text-xl font-bold">{date === today ? "Hari ini" : "Besok"}</h2>
                <time className="text-sm text-slate-600" dateTime={date}>{dayLabel.format(dayStart(date))}</time>
              </header>
              <div className="rounded-lg bg-emerald-50 p-3 text-sm">
                <h3 className="font-semibold">Prediksi Pikiran</h3>
                {prediction ? (
                  <>
                    <p>Perkiraan beban pikiran: <strong>{prediction.level}</strong>.</p>
                    {prediction.factors.length > 0 && (
                      <ul className="mt-1 list-inside list-disc">
                        {prediction.factors.map((factor) => <li key={factor}>{FACTOR_TEXT[factor]}</li>)}
                      </ul>
                    )}
                  </>
                ) : <p>Belum ada perkiraan untuk tanggal ini.</p>}
              </div>
              {plan ? (
                <>
                  <ol className="grid gap-2">
                    {plan.blocks.map((block) => (
                      <li key={`${block.kind}-${block.start}`} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-emerald-950/10 py-2 text-sm">
                        <strong>{blockLabels[block.kind]}</strong>
                        <span>{displayTime(block.start, date)} – {displayTime(block.end, date)} WIB</span>
                      </li>
                    ))}
                  </ol>
                  {!plan.blocks.some((block) => block.kind === "narik") && <p className="text-sm">Jadwal ini menyarankan waktu untuk istirahat.</p>}
                  {plan.source === "edited" && <p className="text-sm text-slate-600">Jadwal sudah kamu sesuaikan.</p>}
                </>
              ) : <p className="text-sm text-slate-600">Belum ada jadwal tersimpan.</p>}
              {results.consent && (
                <>
                  {plan?.source !== "edited" && (
                    <form action={updateSchedule}>
                      <input type="hidden" name="date" value={date} />
                      <button className={button} type="submit">{plan ? "Perbarui jadwal" : "Buat jadwal"}</button>
                    </form>
                  )}
                  {plan?.blocks.some((block) => block.kind === "narik") && (
                    <form action={updateSchedule} className="grid gap-2 border-t border-emerald-950/10 pt-3">
                      <input type="hidden" name="date" value={date} />
                      <input type="hidden" name="version" value={plan.updated_at} />
                      <label className="grid gap-1 text-sm font-medium">
                        Geser dari jadwal otomatis
                        <select name="offset" defaultValue="0" className="rounded-lg border border-slate-400 p-2">
                          <option value="0">Kembali ke jam otomatis</option>
                          {[15, 30, 45, 60, 75, 90, 105, 120].map((minutes) => (
                            <option key={minutes} value={minutes}>Lebih lambat {minutes} menit</option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" className="w-fit rounded-lg border border-teal-900 px-4 py-2 text-sm font-semibold text-teal-900">Simpan pergeseran</button>
                    </form>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function SchedulePage({ searchParams }: PageProps<"/jadwal">) {
  return (
    <main className="min-h-screen bg-[#f3f5ed] px-4 py-8 text-[#152f26]">
      <div className="mx-auto grid max-w-4xl gap-5">
        <Link className="w-fit text-sm font-semibold underline" href="/beranda">Kembali ke Beranda</Link>
        <h1 className="text-3xl font-bold">Jadwal Waras</h1>
        <Suspense fallback={<p role="status" className={panel}>Memuat jadwal.</p>}>
          <ScheduleContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
