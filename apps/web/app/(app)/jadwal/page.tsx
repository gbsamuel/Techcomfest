import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KawanSays } from "@/components/nw/Brand";
import { WeekBars } from "@/components/nw/WeekBars";
import { readWeekWork } from "@/lib/narik/week";
import { ScheduleTabs } from "./schedule-tabs";
import { FACTOR_TEXT } from "@narik-waras/models";
import { readPlannerResults, type StoredPlan } from "@/lib/jadwal/data";
import { dateKey, dayStart, shiftDay } from "@/lib/jadwal/planner";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateSchedule } from "./actions";
import { ScheduleSubmitButton } from "./submit-button";

const notices: Record<string, string> = {
  tersimpan: "Jadwal dan perkiraan yang tersedia sudah disimpan.",
  diperbarui: "Jadwal otomatis sudah dihitung ulang. Jam bisa tetap sama jika data dan pengaturanmu sama.",
  "belum-aktif": "Penyimpanan jadwal belum diaktifkan di server.",
  persetujuan: "Aktifkan persetujuan data kesehatan di Profil untuk membuat jadwal dari riwayatmu.",
  tanggal: "Tanggal sudah berganti. Pilih jadwal hari ini atau besok.",
  pergeseran: "Jam tersebut tidak bisa disimpan karena jadwal akan keluar dari rentang yang diperbolehkan. Coba pergeseran lain.",
  berubah: "Jadwal sudah berubah sejak halaman ini dibuka. Periksa jadwal terbaru.",
  gagal: "Jadwal belum bisa disimpan. Coba lagi.",
};

const panel = "nw-glass rounded-[28px] p-5 sm:p-6";
const button = "nw-btn nw-btn-primary min-h-11 px-5 text-sm";
const dayLabel = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" });
const timeLabel = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const dots = { narik: "bg-brand", istirahat: "bg-white ring-[3px] ring-brand", tidur: "bg-faint", pulang: "bg-brand" } as const;

function displayTime(iso: string, day: string) {
  const at = new Date(iso);
  const time = timeLabel.format(at);
  return dateKey(at) === day ? time : `${time} (${dayLabel.format(at)})`;
}

function Timeline({ plan, date }: { plan: StoredPlan; date: string }) {
  const firstWork = plan.blocks.findIndex(block => block.kind === "narik");
  const lastWork = plan.blocks.findLastIndex(block => block.kind === "narik");
  const events = plan.blocks.flatMap((block, index) => {
    const end = displayTime(block.end, date);
    const restMinutes = Math.round((Date.parse(block.end) - Date.parse(block.start)) / 60_000);
    const title = block.kind === "narik" ? index === firstWork ? "Mulai narik" : "Lanjut narik"
      : block.kind === "istirahat" ? "Istirahat " + restMinutes + " menit" : "Tidur";
    const event = { kind: block.kind, at: block.start, title, note: "Sampai " + end + " WIB" };
    return index === lastWork
      ? [event, { kind: "pulang" as const, at: block.end, title: "Pulang", note: null }]
      : [event];
  });
  return (
    <ol className="nw-glass rounded-[28px] px-5 py-3">
      {events.map((event, index) => (
        <li key={event.kind + event.at} className="flex gap-4">
          <time dateTime={event.at} className="w-12 pt-[15px] text-[15px] font-bold tabular-nums text-ink-2">{timeLabel.format(new Date(event.at))}</time>
          <div className="flex w-4 flex-col items-center" aria-hidden="true">
            <span className={"mt-[19px] h-3 w-3 shrink-0 rounded-full " + dots[event.kind]} />
            {index < events.length - 1 && (
              <span className={"mt-1.5 flex-1 " + (event.kind === "pulang" ? "w-[3px] border-l-[3px] border-dotted border-faint" : "nw-marka-v")}
                style={event.kind === "pulang" ? undefined : { background: "repeating-linear-gradient(180deg,#123B2E 0 8px,transparent 8px 14px)" }} />
            )}
          </div>
          <div className={"flex-1 py-3 " + (index < events.length - 1 ? "border-b border-hair" : "")}>
            <p className="text-[17px] font-bold tracking-[-0.01em]">{event.title}</p>
            {event.note && <p className="mt-0.5 text-[14px] leading-[1.45] text-sub">{event.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

async function ScheduleContent({ searchParams }: Pick<PageProps<"/jadwal">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

  const now = new Date();
  const today = dateKey(now);
  const { status, hari } = await searchParams;
  const viewingToday = hari === "ini";
  const date = viewingToday ? today : shiftDay(today, 1);
  const label = viewingToday ? "Hari ini" : "Besok";
  const notice = typeof status === "string" && Object.hasOwn(notices, status) ? notices[status] : null;
  const [results, week, settings] = await Promise.all([
    readPlannerResults(supabase, userId, date, date).catch(() => null),
    readWeekWork(supabase, userId, now),
    supabase.from("driver_settings").select("departure_time").eq("user_id", userId).maybeSingle(),
  ]);
  const header = (
    <div className="flex items-end justify-between gap-4 px-1 lg:px-0">
      <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:text-[40px]">Jadwal</h1>
      <Link href={viewingToday ? "/jadwal" : "/jadwal?hari=ini"} className="nw-press min-h-9 self-end rounded-full px-2 py-2 text-sm font-semibold text-brand underline">
        {viewingToday ? "Lihat jadwal besok" : "Lihat jadwal hari ini"}
      </Link>
    </div>
  );
  if (!results) return <>{header}<p role="alert" className={panel}>Jadwal belum bisa dimuat. Coba lagi.</p></>;

  const plan = results.plans.at(0);
  const prediction = results.predictions.at(0);
  const hasWork = plan?.blocks.some(block => block.kind === "narik");
  const canUpdate = plan?.source !== "edited";
  const day = (
    <div className="nw-anim-in flex flex-col gap-4">
      <time className="sr-only" dateTime={date}>{dayLabel.format(dayStart(date))}</time>
      <KawanSays mood="content" tone="lime" size={44}>
        {prediction ? <>Perkiraan beban pikiran <strong>{prediction.level}</strong>.
          {prediction.factors.length > 0 && <ul className="mt-1 list-inside list-disc">{prediction.factors.map(factor => <li key={factor}>{FACTOR_TEXT[factor]}</li>)}</ul>}
        </> : "Belum ada perkiraan beban pikiran untuk tanggal ini."}
      </KawanSays>
      {plan ? <Timeline plan={plan} date={date} /> : <p className={panel}>Belum ada jadwal tersimpan.</p>}
      {plan && !hasWork && <p className="px-1 text-sm text-sub">Jadwal ini menyarankan waktu untuk istirahat.</p>}
      {plan?.source === "edited" && <p className="px-1 text-sm text-sub">Jadwal sudah kamu sesuaikan.</p>}
      {results.consent && settings.error && (
        <p role="alert" className={panel}>Jam berangkat belum bisa dimuat. Coba muat ulang.</p>
      )}
      {results.consent && !settings.error && !settings.data?.departure_time && (
        <div className={panel + " flex flex-col items-start gap-3"}>
          <p>Isi jam berangkat biasa supaya Narik Waras bisa menyusun jadwal.</p>
          <Link href="/profil#jam-berangkat" className={button}>Isi jam berangkat di Profil</Link>
        </div>
      )}
      {results.consent && settings.data?.departure_time && (canUpdate || hasWork) && (
        <div className={panel + " grid gap-4"}>
          {canUpdate && (
            <form action={updateSchedule}>
              <input type="hidden" name="date" value={date} />
              {plan && <input type="hidden" name="mode" value="refresh" />}
              <ScheduleSubmitButton className={button} pendingLabel={plan ? "Memperbarui jadwal…" : "Membuat jadwal…"}>
                {plan ? "Perbarui jadwal" : "Buat jadwal"}
              </ScheduleSubmitButton>
            </form>
          )}
          {plan && hasWork && (
            <form action={updateSchedule} className="grid gap-3">
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="version" value={plan.updated_at} />
              <label className="grid gap-2 text-sm font-semibold">
                Geser dari jadwal otomatis
                <select name="offset" defaultValue="0" className="min-h-11 rounded-2xl bg-fill px-3 text-ink">
                  <option value="0">Kembali ke jam otomatis</option>
                  {[15, 30, 45, 60, 75, 90, 105, 120].map(minutes => (
                    <option key={minutes} value={minutes}>Lebih lambat {minutes} menit</option>
                  ))}
                </select>
              </label>
              <ScheduleSubmitButton pendingLabel="Menyimpan pergeseran…" className="nw-btn nw-glass min-h-11 w-fit rounded-full px-5 text-sm font-semibold text-brand">
                Simpan pergeseran
              </ScheduleSubmitButton>
            </form>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {header}
      {notice && <p role="status" className={panel}>{notice}</p>}
      {!results.consent && (
        <p className={panel}>Untuk membuat jadwal dari riwayatmu, aktifkan persetujuan data kesehatan di <Link className="underline" href="/profil">Profil</Link>.</p>
      )}
      <ScheduleTabs key={date} day={day} dayLabel={label} week={
        <div className="nw-glass nw-anim-in flex flex-col gap-5 rounded-[28px] p-6">
          <WeekBars hours={week?.hours ?? null} layout="schedule" />
        </div>
      } />
    </>
  );
}

export default function SchedulePage({ searchParams }: PageProps<"/jadwal">) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:gap-6 lg:px-0 lg:pb-0 lg:pt-0">
      <Suspense fallback={<p role="status" className={panel}>Memuat jadwal.</p>}>
        <ScheduleContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
