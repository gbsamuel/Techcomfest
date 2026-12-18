"use client";

import Link from "next/link";
import { useNow } from "@/components/nw/useNow";
import { KawanMotor, KawanSays } from "@/components/nw/Brand";
import { type OrbMood, type OrbTone } from "@/components/nw/Orb";
import { changeShift } from "./actions";
import { ShiftButton } from "./controls";

const PERINGATAN = 3.5 * 3600;
const BATAS_ISTIRAHAT = 4 * 3600;
const BOX = 300;
const C = BOX / 2;
const R = 116;
const KELILING = 2 * Math.PI * R;

const clockLabel = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });
const STATUS: Record<'aman' | 'siap' | 'stop', { chip: string; label: string; tone: OrbTone; mood: OrbMood; kata: string }> = {
  aman: { chip: 'bg-lime text-brand', label: 'Masih segar', tone: 'lime', mood: 'happy', kata: 'HP boleh disimpan. Aku diam selama kamu di jalan.' },
  siap: { chip: 'bg-[#FFC883] text-[#4D3010]', label: 'Sebentar lagi istirahat', tone: 'warn', mood: 'tired', kata: 'Udah hampir 4 jam. Cari tempat berhenti yang enak, ya.' },
  stop: { chip: 'bg-[#FFA79C] text-[#4D1C18]', label: 'Waktunya istirahat', tone: 'stop', mood: 'sleepy', kata: 'Udah 4 jam di jalan. Berhenti dulu, modalmu itu badanmu.' },
};

export function RideScreen({ shift, status, asOf, workMs, uninterruptedMs, paused, plannedEnd }: {
  shift: { id: string; revision: number; started_at: string; ended_at: string | null } | null;
  status?: string | string[]; asOf: number; workMs: number; uninterruptedMs: number; paused: boolean; plannedEnd: string | null;
}) {
  const now = useNow(asOf, 250);
  const active = Boolean(shift && !shift.ended_at);
  const elapsed = active && !paused && now ? Math.max(0, now - asOf) : 0;
  const s = Math.floor((workMs + elapsed) / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const dtk = s % 60;
  const continuous = active ? (uninterruptedMs + elapsed) / 1000 : 0;
  const sisa = Math.max(0, BATAS_ISTIRAHAT - continuous);
  const sisaMenit = Math.ceil(sisa / 60);
  const sisaTeks = sisa <= 0 ? "Sekarang" : sisaMenit < 60 ? `${sisaMenit} menit lagi` : `${Math.floor(sisaMenit / 60)} j ${sisaMenit % 60} m lagi`;
  const frac = Math.min(1, continuous / BATAS_ISTIRAHAT);
  const st = STATUS[continuous >= BATAS_ISTIRAHAT ? "stop" : continuous >= PERINGATAN ? "siap" : "aman"];
  const action = changeShift.bind(null, shift?.id ?? null, shift?.revision ?? null);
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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 rounded-full bg-white/[.08] px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-lime" style={{ animation: 'nw-live 1.8s ease-in-out infinite' }} />
          <p className="text-[13px] font-semibold text-white/80" suppressHydrationWarning>{active && shift ? `Narik sejak ${clockLabel.format(new Date(shift.started_at))}` : "Narik"}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${st.chip}`}>{paused ? "Sedang jeda" : active ? st.label : "Siap narik?"}</span>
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
            {paused ? "Sedang istirahat" : active ? sisaTeks : "–"}
          </p>
        </div>
        <div className="rounded-[22px] border border-white/10 bg-white/[.08] px-5 py-4">
          <p className="text-[12px] font-semibold text-white/60">Pulang</p>
          <p className="mt-1 text-[20px] font-extrabold tracking-[-0.02em] tabular-nums">{plannedEnd ? clockLabel.format(new Date(plannedEnd)) : "–"}</p>
        </div>
      </div>

      {status === "gagal" && <p role="alert" className="mt-4 text-sm text-white">Perubahan belum tersimpan. Coba lagi.</p>}
      {status === "berubah" && <p role="status" className="mt-4 text-sm text-white">Sesi sudah berubah. Status terbaru ditampilkan.</p>}
      <div className="flex-1" />
      <KawanSays tone={st.tone} mood={st.mood} size={44} dark className="mb-5 mt-6">
        <p className="font-semibold">{paused ? "Ambil waktu untuk istirahat." : active ? st.kata : "Siap mulai narik?"}</p>
      </KawanSays>
      <form action={action} className="flex flex-col gap-3">
        {active && paused && <ShiftButton action="resume" className="nw-btn-lime h-[56px] text-[17px]">Lanjut narik</ShiftButton>}
        {active && !paused && <ShiftButton action="pause" className="nw-btn-lime h-[56px] text-[17px]">Berhenti dulu</ShiftButton>}
        {active && <ShiftButton action="finish" className="h-[52px] border border-white/15 bg-white/[.08] text-[16px] text-white">Selesai hari ini</ShiftButton>}
        {!active && <ShiftButton action="start" className="nw-btn-lime h-[56px] text-[17px]">Mulai narik</ShiftButton>}
        {!active && <Link href={shift?.ended_at ? "/pulang" : "/beranda"} className="nw-btn h-[52px] border border-white/15 bg-white/[.08] text-white">{shift?.ended_at ? "Lihat rekap pulang" : "Kembali ke Beranda"}</Link>}
        {paused && <Link href="/istirahat" className="nw-btn h-[52px] border border-white/15 bg-white/[.08] text-white">Buka waktu istirahat</Link>}
      </form>
    </div>
  );
}
