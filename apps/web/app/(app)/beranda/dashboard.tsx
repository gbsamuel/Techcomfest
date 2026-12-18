'use client';

import Link from 'next/link';
import { Orb, type OrbTone } from '@/components/nw/Orb';
import { useShellUser } from '@/components/nw/MobileShell';
import { WeekBars } from "@/components/nw/WeekBars";
import { KawanMotor } from '@/components/nw/Brand';
import { useTestSession, type TestSummary } from '@/lib/cek-mata/test-session';

const WARNA: Record<'green' | 'yellow' | 'red', { tone: OrbTone; label: string; level: number; chip: string }> = {
  green: { tone: 'lime', label: 'Siap', level: 0.85, chip: 'bg-lime text-brand' },
  yellow: { tone: 'warn', label: 'Mulai turun', level: 0.5, chip: 'bg-[#FFC883] text-[#4D3010]' },
  red: { tone: 'stop', label: 'Perlu istirahat', level: 0.2, chip: 'bg-[#FFA79C] text-[#4D1C18]' },
};

function sapaan(h: number) {
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function Meter({ value, delay, bar = 'bg-lime' }: { value: number; delay: number; bar?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
      <div className={`h-full origin-left rounded-full ${bar}`} style={{ width: `${Math.round(value * 100)}%`, animation: `nw-fill .9s cubic-bezier(.2,.8,.2,1) ${delay}s both` }} />
    </div>
  );
}


const TILES = [
  { href: '/jadwal', label: 'Jadwal besok', note: 'Lihat jadwal', bg: 'bg-mint', fg: 'bg-white text-brand', icon: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></> },
  { href: '/lega', label: 'Lega', note: 'Lagi kepikiran?', bg: 'bg-[#DDEBF7]', fg: 'bg-white text-[#2D5F8A]', icon: <path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" /> },
  { href: '/kawan', label: 'Kawan Waras', note: 'Tanya apa aja', bg: 'bg-lime', fg: 'bg-brand text-lime', icon: <path d="M4.5 5.5h15v10.5H10l-5.5 4z" /> },
];

type Indicator = { tone: string; label: string; reason: string };

type DashboardProps = {
  date: string;
  hour: number;
  today: string;
  checked: boolean;
  active: boolean;
  checkInError: boolean;
  energy: Indicator | null;
  mood: Indicator | null;
  sleep: string | null;
  test: TestSummary | null;
  testLoadError: boolean;
  road: { start: string; rest: string; end: string; position: number } | null;
  tomorrowEnd: string | null;
  hours: number[] | null;
};

export function Dashboard({ date, hour, today, checked, active, checkInError, energy, mood, sleep, test, testLoadError, road, tomorrowEnd, hours }: DashboardProps) {
  const { shortName } = useShellUser();
  const { result } = useTestSession();
  const sessionResult = result?.date === today ? result : null;
  const testSummary = sessionResult ?? test;
  const w = energy ? WARNA[energy.tone === "rose" ? "red" : energy.tone === "amber" ? "yellow" : "green"] : null;
  const actionLabel = active ? "Buka sesi narik" : checked ? "Mulai narik" : "Cek Waras dulu";
  const actionHref = active || checked ? "/narik" : "/cek-waras";
  const position = road?.position ?? 0;
  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:gap-6 lg:px-0 lg:pb-0 lg:pt-0">
      <header className="flex items-end justify-between gap-4 px-1 lg:px-0">
        <div>
          <p className="text-[14px] font-semibold text-sub" suppressHydrationWarning>{date}</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] lg:text-[40px]" suppressHydrationWarning>
            {sapaan(hour)}, <br className="lg:hidden" />
            {shortName}
          </h1>
        </div>
        <Link href="/profil" aria-label="Profil" className="nw-press nw-glass grid h-11 w-11 shrink-0 place-items-center rounded-full lg:hidden">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
        </Link>
        <Link href={actionHref} className="nw-btn nw-btn-primary hidden h-12 px-7 text-[16px] lg:flex">
          {actionLabel}
        </Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
        {/* Kartu status: identitas utama, hijau tua dengan Kawan Waras */}
        <section className="nw-brand-panel nw-anim-in relative overflow-hidden rounded-[32px] p-6 text-white lg:p-8">
          {energy && w ? (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-white/60">Kondisimu hari ini</p>
                <span className={`rounded-full px-3 py-1 text-[13px] font-bold ${w.chip}`}>{energy.label}</span>
              </div>
              <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <Orb size={112} tone={w.tone} face shadow />
                <div className="nw-bubble min-w-0 flex-1 rounded-[22px] border border-white/12 bg-white/10 px-5 py-4 sm:before:block before:hidden">
                  <p className="text-[19px] font-bold leading-snug tracking-[-0.01em]">{energy.label}</p>
                  <p className="mt-1.5 text-[15px] leading-[1.5] text-white/75">{energy.reason}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-medium text-white/60">Tenaga</p>
                  <p className="text-[19px] font-bold tracking-[-0.01em]">{energy.label}</p>
                  <Meter value={w.level} delay={0.2} />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-medium text-white/60">Pikiran</p>
                  <p className="text-[19px] font-bold tracking-[-0.01em]">{mood?.label ?? 'Belum ada catatan'}</p>
                  <Meter value={mood ? WARNA[mood.tone === 'rose' ? 'red' : mood.tone === 'amber' ? 'yellow' : 'green'].level : 0} delay={0.35} bar="bg-white" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="rounded-full bg-white/10 px-3 py-1 text-white/80">Tidur {sleep}</span>
                <Link href="/cek-waras?ubah=1" className="ml-auto font-semibold text-lime">Cek ulang</Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <p className="text-[13px] font-semibold text-white/60">{checkInError ? "Cek Waras belum bisa dimuat" : "Sebelum berangkat"}</p>
              <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <Orb size={112} tone="lime" face="happy" shadow style={{ animation: 'nw-float 3s ease-in-out infinite alternate' }} />
                <div className="nw-bubble min-w-0 flex-1 rounded-[22px] border border-white/12 bg-white/10 px-5 py-4 sm:before:block before:hidden">
                  <p className="text-[19px] font-bold leading-snug tracking-[-0.01em]">Halo, {shortName}! Cek kondisimu dulu, ya.</p>
                  <p className="mt-1.5 text-[15px] leading-[1.5] text-white/75">Beberapa pertanyaan singkat, sekitar 20 detik. Habis itu aku bantu atur kapan istirahat.</p>
                </div>
              </div>
              <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {['Tidur terakhir', 'Ngantuk', 'Suasana hati', 'Hari kemarin'].map((x, i) => (
                  <li key={x} className="flex items-center gap-2.5 rounded-2xl bg-white/[.07] px-3 py-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime text-[13px] font-extrabold text-brand">{i + 1}</span>
                    <span className="text-[13px] font-semibold leading-tight text-white/85">{x}</span>
                  </li>
                ))}
              </ol>
              <Link href="/cek-waras" className="nw-btn nw-btn-lime h-12 self-start px-6 text-[16px]">
                Mulai Cek Waras
              </Link>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-5 lg:gap-6">
          {/* Jalan hari ini: garis marka dengan Kawan Waras berjalan sesuai jam */}
          <section className="nw-glass flex flex-col gap-5 rounded-[28px] p-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[17px] font-bold tracking-[-0.01em]">Jalan hari ini</p>

            </div>
            <div className="relative pt-[50px]">
              <span
                aria-hidden="true"
                className="absolute top-0 z-10 -translate-x-1/2 transition-[left] duration-700"
                style={{ left: `clamp(32px, ${position * 100}%, calc(100% - 32px))` }}
                suppressHydrationWarning
              >
                <KawanMotor width={64} />
              </span>
              <div className="relative h-9 overflow-hidden rounded-full bg-brand">
                <span className="nw-marka absolute inset-x-4 top-1/2 -translate-y-1/2" />
                <span className="absolute inset-y-0 left-0 bg-white/10" style={{ width: `${position * 100}%` }} suppressHydrationWarning />
              </div>
              <div className="mt-3 grid grid-cols-3 text-[13px]">
                <div><p className="text-sub">Mulai</p><p className="font-bold tabular-nums">{road?.start ?? "–"}</p></div>
                <div className="text-center"><p className="text-sub">Istirahat</p><p className="font-bold tabular-nums">{road?.rest ?? "–"}</p></div>
                <div className="text-right"><p className="text-sub">Pulang</p><p className="font-bold tabular-nums">{road?.end ?? "–"}</p></div>
              </div>
            </div>
            <p className="rounded-2xl bg-mint px-4 py-3 text-[14px] leading-[1.5] text-ink-2">{road ? "Waktu dari Jadwal Waras hari ini." : "Belum ada jadwal narik hari ini."}</p>
          </section>

          <div className="grid grid-cols-3 gap-3">
            {TILES.map((t) => (
              <Link key={t.href} href={t.href} className={`nw-press flex flex-col gap-3 rounded-[22px] p-4 ${t.bg}`}>
                <span className={`grid h-10 w-10 place-items-center rounded-full ${t.fg}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
                </span>
                <span>
                  <span className="block text-[14px] font-bold leading-tight">{t.label}</span>
                  <span className="mt-0.5 block text-[12px] text-sub">{t.href === "/jadwal" && tomorrowEnd ? "Pulang " + tomorrowEnd : t.note}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-6">
        {/* Tes Reaksi + Cek Mata */}
        <section className="relative flex flex-col gap-4 overflow-hidden rounded-[28px] bg-lime p-6 text-brand">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[17px] font-extrabold tracking-[-0.01em]">Tes Reaksi + Cek Mata</p>
              <p className="mt-1 max-w-[30ch] text-[14px] leading-[1.5] text-brand/75">
                {sessionResult?.quick ? 'Hasil tes 30 detik hari ini.' : testSummary
                  ? 'Hasil tes hari ini.'
                  : 'Ketuk saat aku muncul. Pilih tes 30 detik atau 3 menit.'}
              </p>
            </div>
            <Orb size={56} tone="ok" face={testSummary ? 'content' : 'neutral'} />
          </div>
          {testSummary ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: 'Reaksi', v: testSummary.medianMs === null ? '-' : testSummary.medianMs + ' ms' },
                { l: 'Telat', v: testSummary.lapses === null ? '-' : testSummary.lapses + 'x' },
                { l: 'Terpejam', v: testSummary.perclos === null ? '-' : Math.round(testSummary.perclos * 100) + '%' },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-white/55 px-3 py-2.5">
                  <p className="text-[12px] text-brand/70">{x.l}</p>
                  <p className="text-[17px] font-extrabold tabular-nums">{x.v}</p>
                </div>
              ))}
            </div>
          ) : (
            <div aria-hidden="true" className="flex items-center gap-3 rounded-2xl bg-white/45 px-4 py-3">
              <svg width="34" height="20" viewBox="0 0 34 20" fill="none" stroke="#123B2E" strokeWidth="2" strokeLinecap="round"><path d="M2 10c4-6 9-8 15-8s11 2 15 8c-4 6-9 8-15 8S6 16 2 10z" /><circle cx="17" cy="10" r="4" fill="#123B2E" /></svg>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-brand/15"><div className="h-full w-[82%] rounded-full bg-brand" /></div>
              <span className="text-[13px] font-bold">Kamera opsional</span>
            </div>
          )}
          {!sessionResult && testLoadError && (
            <p role="status" className="text-[13px] text-brand">Riwayat Tes Reaksi belum bisa dimuat.</p>
          )}
          <div className="flex items-center gap-3">
            <Link href="/tes-reaksi" className="nw-btn nw-btn-primary h-11 px-5 text-[15px]">
              {testSummary ? 'Ulangi tes' : 'Mulai tes'}
            </Link>
            <p className="text-[12px] leading-snug text-brand/70">Gambar wajah tidak disimpan.</p>
          </div>
        </section>

        {/* Minggu ini */}
        <Link href="/jadwal" className="nw-press nw-glass flex flex-col gap-4 rounded-[28px] p-6">
          <div className="flex items-baseline justify-between">
            <p className="text-[17px] font-bold tracking-[-0.01em]">Minggu ini</p>

          </div>
          <WeekBars hours={hours} />
        </Link>
      </div>

      <div className="flex-1 lg:hidden" />
      <div className="sticky bottom-[86px] z-20 -mx-5 px-5 pb-2 pt-6 lg:hidden" style={{ background: 'linear-gradient(to top, rgba(230,238,226,.96) 55%, rgba(230,238,226,0))' }}>
        <Link href={actionHref} className="nw-btn nw-btn-primary h-[56px] text-[17px]">
          {actionLabel}
        </Link>
      </div>
    </div>
  );
}
