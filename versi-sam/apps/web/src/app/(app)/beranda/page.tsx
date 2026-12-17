'use client';

import Link from 'next/link';
import { evaluateWarasIndex } from '@narik-waras/models';
import { Orb, type OrbTone } from '@/components/nw/Orb';
import { useShellUser } from '@/components/nw/MobileShell';
import { KawanMotor } from '@/components/nw/Brand';
import { useLocal, useNow } from '@/components/nw/useLocal';
import type { TesHasil } from '../tes-reaksi/page';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Nilai tengah tiap pilihan jam tidur di Cek Waras.
const TIDUR_JAM = [4.5, 5.5, 6.5, 7.5];
const TIDUR_TEKS = ['Kurang dari 5 jam', '5 sampai 6 jam', '6 sampai 7 jam', '7 jam atau lebih'];
const SUASANA = ['Tenang', 'Cukup tenang', 'Biasa', 'Agak tertekan', 'Sangat tertekan'];
const WARNA: Record<'green' | 'yellow' | 'red', { tone: OrbTone; label: string; level: number; chip: string }> = {
  green: { tone: 'lime', label: 'Siap', level: 0.85, chip: 'bg-lime text-brand' },
  yellow: { tone: 'warn', label: 'Mulai turun', level: 0.5, chip: 'bg-[#FFC883] text-[#4D3010]' },
  red: { tone: 'stop', label: 'Perlu istirahat', level: 0.2, chip: 'bg-[#FFA79C] text-[#4D1C18]' },
};

// Jadwal contoh hari ini (jam).
const MULAI = 6;
const PULANG = 16;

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

// Jam kerja minggu ini (data contoh, sama dengan tab Minggu di Jadwal).
const JAM_MINGGU = [9.5, 10, 8, 10.5, 7.5, 9, 0];
const HARI_PENDEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const TILES = [
  { href: '/jadwal', label: 'Jadwal besok', note: 'Pulang 16.00', bg: 'bg-mint', fg: 'bg-white text-brand', icon: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></> },
  { href: '/lega', label: 'Lega', note: 'Lagi kepikiran?', bg: 'bg-[#DDEBF7]', fg: 'bg-white text-[#2D5F8A]', icon: <path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" /> },
  { href: '/kawan', label: 'Kawan Waras', note: 'Tanya apa aja', bg: 'bg-lime', fg: 'bg-brand text-lime', icon: <path d="M4.5 5.5h15v10.5H10l-5.5 4z" /> },
];

export default function BerandaPage() {
  const { shortName } = useShellUser();
  const [kss, , ready] = useLocal<number | null>('cek-kss', null);
  const [tidur] = useLocal<number | null>('cek-tidur', null);
  const [mood] = useLocal<number | null>('cek-mood', null);
  const [pemicu] = useLocal<string | null>('cek-pemicu', null);
  const [tes] = useLocal<TesHasil | null>('tes-hasil', null);
  const [riwayat] = useLocal<TesHasil[]>('tes-riwayat', []);
  const nowMs = useNow(60_000);
  const now = new Date(nowMs);
  const tanggal = `${HARI[now.getDay()]}, ${now.getDate()} ${BULAN[now.getMonth()]}`;
  const sudahCek = ready && kss !== null;

  // Indeks Waras dari packages/models. Hasil Tes Reaksi + Cek Mata hari ini ikut dipakai
  // (kecuali mode demo); garis dasar dari tes-tes sebelumnya di perangkat yang sama.
  const tesHariIni = tes && !tes.demo && new Date(tes.at).toDateString() === now.toDateString() ? tes : null;
  const riwayatAsli = riwayat.filter((r) => !r.demo && r !== tes && r.at !== tesHariIni?.at);
  const hasil = sudahCek
    ? evaluateWarasIndex({
        kss: kss!,
        mood,
        sleepHours: TIDUR_JAM[tidur ?? 3],
        deviceType: tesHariIni?.deviceType ?? 'touch',
        medianRtMs: tesHariIni?.medianRtMs ?? null,
        lapses: tesHariIni?.lapses ?? null,
        perclos: tesHariIni?.perclos ?? null,
        eyeAvailable: tesHariIni?.eyeAvailable ?? false,
        history: riwayatAsli.map((r) => ({ deviceType: r.deviceType, medianRtMs: r.medianRtMs, lapses: r.lapses, perclos: r.perclos })),
      })
    : null;
  const tesTampil = tesHariIni ?? (tes && new Date(tes.at).toDateString() === now.toDateString() ? tes : null);
  const totalMinggu = JAM_MINGGU.reduce((a, b) => a + b, 0);
  const w = hasil ? WARNA[hasil.color] : null;

  const jam = now.getHours() + now.getMinutes() / 60;
  const posisi = Math.min(1, Math.max(0, (jam - MULAI) / (PULANG - MULAI)));

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:gap-6 lg:px-0 lg:pb-0 lg:pt-0">
      <header className="flex items-end justify-between gap-4 px-1 lg:px-0">
        <div>
          <p className="text-[14px] font-semibold text-sub" suppressHydrationWarning>{tanggal}</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] lg:text-[40px]" suppressHydrationWarning>
            {sapaan(now.getHours())}, <br className="lg:hidden" />
            {shortName}
          </h1>
        </div>
        <Link href="/profil" aria-label="Profil" className="nw-press nw-glass grid h-11 w-11 shrink-0 place-items-center rounded-full lg:hidden">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
        </Link>
        <Link href={sudahCek ? '/narik' : '/cek-waras'} className="nw-btn nw-btn-primary hidden h-12 px-7 text-[16px] lg:flex">
          {sudahCek ? 'Mulai narik' : 'Cek Waras dulu'}
        </Link>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6">
        {/* Kartu status: identitas utama, hijau tua dengan Kawan Waras */}
        <section className="nw-brand-panel nw-anim-in relative overflow-hidden rounded-[32px] p-6 text-white lg:p-8">
          {hasil && w ? (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-white/60">Kondisimu hari ini</p>
                <span className={`rounded-full px-3 py-1 text-[13px] font-bold ${w.chip}`}>{w.label}</span>
              </div>
              <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <Orb size={112} tone={w.tone} face shadow />
                <div className="nw-bubble min-w-0 flex-1 rounded-[22px] border border-white/12 bg-white/10 px-5 py-4 sm:before:block before:hidden">
                  <p className="text-[19px] font-bold leading-snug tracking-[-0.01em]">{hasil.headline}</p>
                  <p className="mt-1.5 text-[15px] leading-[1.5] text-white/75">{hasil.guidance}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-medium text-white/60">Tenaga</p>
                  <p className="text-[19px] font-bold tracking-[-0.01em]">{w.label}</p>
                  <Meter value={w.level} delay={0.2} />
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-medium text-white/60">Pikiran</p>
                  <p className="text-[19px] font-bold tracking-[-0.01em]">{mood ? SUASANA[mood - 1] : 'Dilewati'}</p>
                  <Meter value={mood ? mood / 5 : 0} delay={0.35} bar="bg-white" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="rounded-full bg-white/10 px-3 py-1 text-white/80">Tidur {TIDUR_TEKS[tidur ?? 3].toLowerCase()}</span>
                {pemicu && pemicu !== 'Nggak ada' && <span className="rounded-full bg-white/10 px-3 py-1 text-white/80">Kepikiran {pemicu.toLowerCase()}</span>}
                <Link href="/cek-waras" className="ml-auto font-semibold text-lime">Cek ulang</Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <p className="text-[13px] font-semibold text-white/60">Sebelum berangkat</p>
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
              <span className="text-[12px] text-faint">Data contoh</span>
            </div>
            <div className="relative pt-[50px]">
              <span
                aria-hidden="true"
                className="absolute top-0 z-10 -translate-x-1/2 transition-[left] duration-700"
                style={{ left: `clamp(32px, ${posisi * 100}%, calc(100% - 32px))` }}
                suppressHydrationWarning
              >
                <KawanMotor width={64} />
              </span>
              <div className="relative h-9 overflow-hidden rounded-full bg-brand">
                <span className="nw-marka absolute inset-x-4 top-1/2 -translate-y-1/2" />
                <span className="absolute inset-y-0 left-0 bg-white/10" style={{ width: `${posisi * 100}%` }} suppressHydrationWarning />
              </div>
              <div className="mt-3 grid grid-cols-3 text-[13px]">
                <div><p className="text-sub">Mulai</p><p className="font-bold tabular-nums">06.00</p></div>
                <div className="text-center"><p className="text-sub">Istirahat</p><p className="font-bold tabular-nums">13.00</p></div>
                <div className="text-right"><p className="text-sub">Pulang</p><p className="font-bold tabular-nums">16.00</p></div>
              </div>
            </div>
            <p className="rounded-2xl bg-mint px-4 py-3 text-[14px] leading-[1.5] text-ink-2">Jam 13.00 biasanya kamu mulai ngantuk, dan memang lagi sepi. Pas buat istirahat.</p>
          </section>

          <div className="grid grid-cols-3 gap-3">
            {TILES.map((t) => (
              <Link key={t.href} href={t.href} className={`nw-press flex flex-col gap-3 rounded-[22px] p-4 ${t.bg}`}>
                <span className={`grid h-10 w-10 place-items-center rounded-full ${t.fg}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.icon}</svg>
                </span>
                <span>
                  <span className="block text-[14px] font-bold leading-tight">{t.label}</span>
                  <span className="mt-0.5 block text-[12px] text-sub">{t.note}</span>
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
                {tesTampil ? 'Hasil tes hari ini.' : 'Ketuk saat aku muncul, kamera melihat seberapa sering matamu terpejam. 3 menit.'}
              </p>
            </div>
            <Orb size={56} tone="ok" face={tesTampil ? 'content' : 'neutral'} />
          </div>
          {tesTampil ? (
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: 'Reaksi', v: tesTampil.medianRtMs ? `${tesTampil.medianRtMs} ms` : '–' },
                { l: 'Telat', v: `${tesTampil.lapses}×` },
                { l: 'Terpejam', v: tesTampil.perclos !== null ? `${tesTampil.perclos}%` : '–' },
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
              <span className="text-[13px] font-bold">Mata terbuka</span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <Link href="/tes-reaksi" className="nw-btn nw-btn-primary h-11 px-5 text-[15px]">
              {tesTampil ? 'Ulangi tes' : 'Mulai tes'}
            </Link>
            <p className="text-[12px] leading-snug text-brand/70">Gambar wajah tidak disimpan.</p>
          </div>
        </section>

        {/* Minggu ini */}
        <Link href="/jadwal" className="nw-press nw-glass flex flex-col gap-4 rounded-[28px] p-6">
          <div className="flex items-baseline justify-between">
            <p className="text-[17px] font-bold tracking-[-0.01em]">Minggu ini</p>
            <span className="text-[12px] text-faint">Data contoh</span>
          </div>
          <div className="flex items-end justify-between gap-4">
            <p className="text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
              {String(totalMinggu).replace('.', ',')} <span className="text-[15px] font-semibold text-sub">jam narik</span>
            </p>
            <span className="rounded-full bg-[#FFE2BD] px-3 py-1 text-[12px] font-bold text-[#6B4210]">{JAM_MINGGU.filter((j) => j > 8).length} hari lewat 8 jam</span>
          </div>
          <div className="relative flex h-[92px] items-end gap-2">
            <span aria-hidden="true" className="nw-marka-brand absolute inset-x-0 h-[3px] opacity-40" style={{ bottom: `${(8 / 11) * 92}px` }} />
            {JAM_MINGGU.map((j, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <div className={`w-full rounded-[8px] ${j > 8 ? 'bg-brand' : 'bg-lime-2'}`} style={{ height: `${Math.max(4, (j / 11) * 92)}px` }} />
              </div>
            ))}
          </div>
          <div className="-mt-2 flex gap-2">
            {HARI_PENDEK.map((h) => <span key={h} className="flex-1 text-center text-[11px] font-semibold text-sub">{h}</span>)}
          </div>
        </Link>
      </div>

      <div className="flex-1 lg:hidden" />
      <div className="sticky bottom-[86px] z-20 -mx-5 px-5 pb-2 pt-6 lg:hidden" style={{ background: 'linear-gradient(to top, rgba(230,238,226,.96) 55%, rgba(230,238,226,0))' }}>
        <Link href={sudahCek ? '/narik' : '/cek-waras'} className="nw-btn nw-btn-primary h-[56px] text-[17px]">
          {sudahCek ? 'Mulai narik' : 'Cek Waras dulu'}
        </Link>
      </div>
    </div>
  );
}
