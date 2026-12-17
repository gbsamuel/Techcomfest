'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { KawanMotor, KawanSays } from '@/components/nw/Brand';
import { Orb, type OrbMood, type OrbTone } from '@/components/nw/Orb';
import { useLocal, useNow } from '@/components/nw/useLocal';
import { jadwalkanPushSimulasi, tandaiSesiNarik, type PushSiap } from '@/components/nw/pushHp';

const PUSH_TEKS: Record<PushSiap, string> = {
  ok: 'Notifikasi HP aktif. Coba tutup browsernya, peringatan tetap muncul.',
  'tidak-didukung': 'Browser ini belum bisa notifikasi HP. Di iPhone, pasang dulu ke layar utama.',
  ditolak: 'Izin notifikasi ditolak. Bisa diizinkan lagi di pengaturan browser.',
  'belum-diatur': 'Notifikasi HP belum diatur di server.',
  gagal: 'Gagal menyalakan notifikasi HP. Coba lagi.',
};

// Dokumen: peringatan di 3,5 jam dan 4 jam narik tanpa jeda.
const PERINGATAN = 3.5 * 3600;
const BATAS_ISTIRAHAT = 4 * 3600;

// Simulasi untuk demo: 1 menit nyata dianggap 4 jam, jadi peringatan 3,5 jam muncul di detik ke-52,5.
const SIM_BATAS = 60;
const SIM_PERINGATAN = SIM_BATAS * (PERINGATAN / BATAS_ISTIRAHAT);

// Notifikasi: hanya memberi tahu, tanpa tombol aksi (dokumen bagian 8).
// Teksnya diubah atas permintaan tim jadi lebih akrab; dokumen bagian 8 perlu disesuaikan.
const NOTIF = {
  siap: (lama: string) => `Eh, kamu udah narik ${lama} nih dan belum istirahat. Ayo cari tempat buat istirahat dulu.`,
  stop: (lama: string) => `Eh, kamu udah narik ${lama} nih dan belum istirahat. Ayo istirahat dulu.`,
} as const;

function lamaTeks(detik: number) {
  const j = Math.floor(detik / 3600);
  const m = Math.floor((detik % 3600) / 60);
  if (j === 0) return `${m} menit`;
  return m === 0 ? `${j} jam` : `${j} jam ${m} menit`;
}

// Lingkar jalan: satu putaran penuh = 4 jam.
const BOX = 300;
const C = BOX / 2;
const R = 116;
const KELILING = 2 * Math.PI * R;

function jamMenit(ms: number) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
}

const STATUS: Record<'aman' | 'siap' | 'stop', { chip: string; label: string; tone: OrbTone; mood: OrbMood; kata: string }> = {
  aman: { chip: 'bg-lime text-brand', label: 'Masih segar', tone: 'lime', mood: 'happy', kata: 'HP boleh disimpan. Aku diam selama kamu di jalan.' },
  siap: { chip: 'bg-[#FFC883] text-[#4D3010]', label: 'Sebentar lagi istirahat', tone: 'warn', mood: 'tired', kata: 'Udah hampir 4 jam. Cari tempat berhenti yang enak, ya.' },
  stop: { chip: 'bg-[#FFA79C] text-[#4D1C18]', label: 'Waktunya istirahat', tone: 'stop', mood: 'sleepy', kata: 'Udah 4 jam di jalan. Berhenti dulu, modalmu itu badanmu.' },
};

export default function NarikPage() {
  const [start, setStart, ready] = useLocal<number | null>('narik-mulai', null);
  const [sim, setSim] = useLocal<boolean>('narik-simulasi', true);
  const now = useNow(250);
  const [notif, setNotif] = useState<keyof typeof NOTIF | null>(null);
  const terkirim = useRef<Set<string>>(new Set());
  const [pushAktif, setPushAktif] = useLocal<boolean>('push-aktif', false);
  const [pushInfo, setPushInfo] = useState<PushSiap | null>(null);
  const [pushProses, setPushProses] = useState(false);

  // Service worker memakai ini untuk mengabaikan peringatan dari sesi narik yang sudah lewat.
  useEffect(() => {
    if (ready) void tandaiSesiNarik(start);
  }, [ready, start]);

  const nyalakanPush = async (mulai: number) => {
    setPushProses(true);
    const hasil = await jadwalkanPushSimulasi(mulai);
    setPushProses(false);
    setPushInfo(hasil);
    setPushAktif(hasil === 'ok');
  };

  useEffect(() => {
    if (ready && start === null) setStart(Date.now());
  }, [ready, start, setStart]);

  const s = ready && start ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const dtk = s % 60;
  const batas = sim ? SIM_BATAS : BATAS_ISTIRAHAT;
  const peringatan = sim ? SIM_PERINGATAN : PERINGATAN;
  const sisa = Math.max(0, batas - s);
  const sisaMenit = Math.ceil(sisa / 60);
  const frac = Math.min(1, s / batas);
  const tahap = s >= batas ? 'stop' : s >= peringatan ? 'siap' : 'aman';
  const st = STATUS[tahap];

  // Tiap jenis peringatan dikirim sekali per sesi narik (dokumen bagian 8).
  useEffect(() => {
    if (!start || tahap === 'aman') return;
    const key = `${start}-${tahap}`;
    if (terkirim.current.has(key)) return;
    terkirim.current.add(key);
    setNotif(tahap);
    navigator.vibrate?.([200, 100, 200]);
    const t = window.setTimeout(() => setNotif((n) => (n === tahap ? null : n)), 9000);
    return () => window.clearTimeout(t);
  }, [tahap, start]);

  const sisaTeks =
    sisa <= 0 ? 'Sekarang' : sim ? `${Math.ceil(sisa)} detik lagi` : sisaMenit < 60 ? `${sisaMenit} menit lagi` : `${Math.floor(sisaMenit / 60)} j ${sisaMenit % 60} m lagi`;

  // Posisi motor di lingkar (mulai dari atas, searah jarum jam).
  const sudut = -Math.PI / 2 + frac * 2 * Math.PI;
  // Motor berdiri tegak lurus jalan: titik tengahnya digeser ke luar supaya roda di atas jalan,
  // lalu diputar sesuai sudut di lingkar (0° di atas, searah jarum jam).
  const MOTOR_W = 58;
  const MOTOR_H = Math.round(MOTOR_W * 0.8);
  const rPusat = R + MOTOR_H / 2 - 6;
  const mx = C + rPusat * Math.cos(sudut);
  const my = C + rPusat * Math.sin(sudut);
  const derajat = frac * 360;

  return (
    <div className="nw-brand-panel relative flex min-h-dvh flex-1 flex-col overflow-hidden px-5 pb-8 pt-12 text-white lg:px-[calc(50%-260px)]">
      {notif && (
        <button
          type="button"
          onClick={() => setNotif(null)}
          role="status"
          aria-live="assertive"
          className="nw-anim-in fixed inset-x-3 top-3 z-50 mx-auto flex max-w-[440px] items-start gap-3 rounded-[22px] bg-white/95 p-3.5 text-left text-ink shadow-[0_18px_40px_-12px_rgba(0,0,0,.55)] backdrop-blur-xl"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-brand">
            <Orb size={30} tone={notif === 'stop' ? 'stop' : 'warn'} face />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-bold">Narik Waras</span>
              <span className="text-[12px] text-sub">{sim ? 'simulasi' : 'sekarang'}</span>
            </span>
            <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{NOTIF[notif](sim ? (notif === 'stop' ? '4 jam' : '3,5 jam') : lamaTeks(notif === 'stop' ? BATAS_ISTIRAHAT : PERINGATAN))}</span>
          </span>
        </button>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 rounded-full bg-white/[.08] px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-lime" style={{ animation: 'nw-live 1.8s ease-in-out infinite' }} />
          <p className="text-[13px] font-semibold text-white/80" suppressHydrationWarning>{ready && start ? `Narik sejak ${jamMenit(start)}` : 'Narik'}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${st.chip}`}>{st.label}</span>
      </div>

      {/* Lingkar jalan: satu putaran = 4 jam, Kawan Waras melaju di atasnya */}
      <div className="relative mx-auto mt-8" style={{ width: BOX, height: BOX }}>
        <svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true" className="absolute inset-0">
          <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="34" />
          <circle
            cx={C} cy={C} r={R} fill="none" stroke="rgba(207,234,90,.22)" strokeWidth="34"
            strokeDasharray={KELILING} strokeDashoffset={KELILING * (1 - frac)}
            transform={`rotate(-90 ${C} ${C})`} style={{ transition: 'stroke-dashoffset 1s linear' }}
          />
          <circle
            cx={C} cy={C} r={R} fill="none" stroke="#CFEA5A" strokeOpacity=".75" strokeWidth="3" strokeDasharray="12 10"
            style={{ animation: 'nw-dash 1.4s linear infinite' }}
          />
          {/* titik 3,5 jam dan 4 jam */}
          {[PERINGATAN, BATAS_ISTIRAHAT].map((t) => {
            const a = -Math.PI / 2 + (t / BATAS_ISTIRAHAT) * 2 * Math.PI;
            return <circle key={t} cx={C + (R + 24) * Math.cos(a)} cy={C + (R + 24) * Math.sin(a)} r="4" fill={t === BATAS_ISTIRAHAT ? '#FFA79C' : '#FFC883'} />;
          })}
        </svg>
        <span
          aria-hidden="true"
          className="absolute"
          style={{ left: mx, top: my, transform: `translate(-50%, -50%) rotate(${derajat}deg)`, transition: 'left .3s linear, top .3s linear, transform .3s linear' }}
          suppressHydrationWarning
        >
          <KawanMotor width={MOTOR_W} tone={st.tone} mood={st.mood} />
        </span>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="flex items-baseline justify-center font-extrabold leading-none tracking-[-0.045em] tabular-nums" suppressHydrationWarning>
              <span className="text-[60px]">{h}:{String(m).padStart(2, '0')}</span>
              <span className="ml-0.5 w-[54px] text-left text-[30px] text-lime">:{String(dtk).padStart(2, '0')}</span>
            </p>
            <p className="mt-2 text-[13px] font-semibold text-white/55">jam : menit : detik</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-[22px] bg-lime px-5 py-4 text-brand">
          <p className="text-[12px] font-semibold text-brand/70">Istirahat berikutnya</p>
          <p className="mt-1 text-[20px] font-extrabold tracking-[-0.02em] tabular-nums" suppressHydrationWarning>
            {sisaTeks}
          </p>
        </div>
        <div className="rounded-[22px] border border-white/10 bg-white/[.08] px-5 py-4">
          <p className="text-[12px] font-semibold text-white/60">Pulang</p>
          <p className="mt-1 text-[20px] font-extrabold tracking-[-0.02em] tabular-nums">16.00</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-[18px] border border-dashed border-white/20 px-4 py-3">
        <label className="flex cursor-pointer items-center gap-3 text-[14px] font-semibold text-white/85">
          <input type="checkbox" checked={sim} onChange={(e) => setSim(e.target.checked)} className="h-5 w-5 accent-[#CFEA5A]" />
          Simulasi demo: 1 menit = 4 jam
        </label>
        {sim && (
          <button type="button" onClick={() => {
              const baru = Date.now();
              terkirim.current.clear();
              setNotif(null);
              setStart(baru);
              if (pushAktif) void nyalakanPush(baru);
            }} className="shrink-0 text-[14px] font-bold text-lime">
            Ulang
          </button>
        )}
      </div>

      {sim && (
        <div className="mt-3 rounded-[18px] bg-white/[.08] px-4 py-3">
          <button
            type="button"
            disabled={pushProses || !start}
            onClick={() => start && void nyalakanPush(start)}
            className="nw-btn h-11 w-full bg-white text-[15px] text-brand disabled:opacity-60"
          >
            {pushProses ? 'Menyalakan…' : pushAktif ? 'Kirim ulang ke HP untuk sesi ini' : 'Nyalakan notifikasi HP'}
          </button>
          <p className="mt-2 text-[13px] leading-snug text-white/70" aria-live="polite">
            {pushInfo ? PUSH_TEKS[pushInfo] : 'Supaya peringatan muncul di layar HP walau browser ditutup.'}
          </p>
        </div>
      )}

      <div className="flex-1" />
      <KawanSays tone={st.tone} mood={st.mood} size={44} dark className="mb-5 mt-6">
        <p className="font-semibold">{st.kata}</p>
      </KawanSays>
      <div className="flex flex-col gap-3">
        <Link href="/istirahat" className="nw-btn nw-btn-lime h-[56px] text-[17px]">
          Berhenti dulu
        </Link>
        <Link href="/pulang" className="nw-btn h-[52px] border border-white/15 bg-white/[.08] text-[16px] text-white hover:bg-white/15">
          Selesai hari ini
        </Link>
      </div>
    </div>
  );
}
