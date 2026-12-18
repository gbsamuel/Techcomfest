'use client';

import { useNow } from "@/components/nw/useNow";
import { useEffect, useState } from 'react';
import { Orb } from '@/components/nw/Orb';
import { KawanSays } from '@/components/nw/Brand';

// Istirahat Beneran (dokumen 7.2): 15 menit, layar tenang, hitung mundur, Jeda Napas opsional, getar saat selesai.
const LAMA = 15 * 60;
const BOX = 272;
const C = BOX / 2;
const R = 124;
const KELILING = 2 * Math.PI * R;

export function RestScreen({ startedAt, nowAt, resume }: {
  startedAt: number;
  nowAt: number;
  resume: (form: FormData) => Promise<void>;
}) {
  const [offline, setOffline] = useState(false);
  const [napas, setNapas] = useState(false);
  const [extension, setExtension] = useState(0);
  const now = useNow(nowAt, 250);
  const lama = LAMA + extension;
  const lewat = Math.max(0, Math.floor((now - startedAt) / 1000));
  const sisa = Math.max(0, lama - lewat);
  const frac = Math.min(1, lewat / lama);
  const selesai = sisa === 0;
  const tarik = Math.floor(lewat / 4) % 2 === 0;

  useEffect(() => {
    if (selesai) navigator.vibrate?.([300, 120, 300]);
  }, [selesai]);

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-hidden px-5 pb-8 pt-12 text-white lg:px-[calc(50%-260px)]" style={{ background: 'radial-gradient(70% 45% at 15% 0%, rgba(95,164,217,.35), transparent 70%), radial-gradient(60% 40% at 100% 100%, rgba(207,234,90,.12), transparent 70%), linear-gradient(180deg, #17314C 0%, #1E4568 100%)' }}>
      {/* bintang kecil: suasana tenang */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[220px] w-full opacity-60" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
        {[[30, 40], [90, 120], [150, 30], [250, 70], [330, 30], [370, 140], [210, 160], [60, 190]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.8 : 1.2} fill="#fff" style={{ animation: `nw-live ${2 + (i % 3)}s ease-in-out ${i * 0.3}s infinite` }} />
        ))}
      </svg>

      <div className="relative flex items-center justify-between">
        <span className="rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white/85">Istirahat Beneran</span>
      </div>

      {/* Lingkar hitung mundur dengan Kawan Waras di tengah */}
      <div className="relative mx-auto mt-8" style={{ width: BOX, height: BOX }}>
        <svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true" className="absolute inset-0">
          <circle cx={C} cy={C} r={R} fill="rgba(255,255,255,.04)" stroke="rgba(255,255,255,.10)" strokeWidth="10" />
          <circle
            cx={C} cy={C} r={R} fill="none" stroke="#9CCBF0" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={KELILING} strokeDashoffset={KELILING * frac}
            transform={`rotate(-90 ${C} ${C})`} style={{ transition: 'stroke-dashoffset .3s linear' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Orb key={napas ? 'napas' : 'diam'} size={napas && !selesai ? 128 : 112} tone="calm" face={selesai ? 'content' : 'calm'} breathe={napas && !selesai} />
          <p className="mt-2 text-[44px] font-extrabold leading-none tracking-[-0.04em] tabular-nums" role="timer" suppressHydrationWarning>
            {Math.floor(sisa / 60)}:{String(sisa % 60).padStart(2, '0')}
          </p>
        </div>
      </div>

      <p className="relative mt-4 min-h-[24px] text-center text-[16px] font-semibold text-white/80" aria-live="polite">
        {selesai ? 'Istirahat selesai.' : napas ? (tarik ? 'Tarik napas…' : 'Buang pelan…') : 'Lima belas menit ini punyamu.'}
      </p>

      {!selesai ? (
        <>
          <div className="relative mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              aria-pressed={offline}
              onClick={() => setOffline((v) => !v)}
              className={`nw-press flex min-h-[60px] items-center gap-3 rounded-[20px] px-4 text-left transition-colors ${offline ? 'bg-lime text-brand' : 'border border-white/12 bg-white/[.07] text-white'}`}
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${offline ? 'bg-brand text-lime' : 'border-2 border-white/30'}`}>
                {offline && <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>}
              </span>
              <span className="flex-1">
                <span className="block text-[16px] font-bold">Matikan status online</span>
                <span className={`block text-[13px] ${offline ? 'text-brand/70' : 'text-white/60'}`}>Di aplikasi ojolmu, biar nggak kepikiran order.</span>
              </span>
            </button>
            <button
              type="button"
              aria-pressed={napas}
              onClick={() => setNapas((v) => !v)}
              className={`nw-press flex min-h-[60px] items-center gap-3 rounded-[20px] px-4 text-left transition-colors ${napas ? 'bg-[#9CCBF0] text-[#17314C]' : 'border border-white/12 bg-white/[.07] text-white'}`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center">
                <Orb size={28} tone="calm" face="calm" />
              </span>
              <span className="flex-1">
                <span className="block text-[16px] font-bold">{napas ? 'Lagi Jeda Napas' : 'Jeda Napas'}</span>
                <span className={`block text-[13px] ${napas ? 'text-[#17314C]/70' : 'text-white/60'}`}>{napas ? 'Ketuk lagi untuk berhenti.' : 'Opsional. Ikuti bulatannya.'}</span>
              </span>
            </button>
          </div>
          <div className="flex-1" />
          <form action={resume} className="relative mt-6 grid">
            <button name="shift_action" value="resume" className="nw-btn nw-btn-lime h-[52px]">Lanjut lebih awal</button>
          </form>
        </>
      ) : (
        <>
          <KawanSays tone="calm" mood="content" size={48} dark className="relative mt-6">
            <p className="font-semibold">Gimana, masih ngantuk?</p>
          </KawanSays>
          <div className="flex-1" />
          <div className="relative mt-6 flex flex-col gap-3">
            <form action={resume} className="grid"><button name="shift_action" value="resume" className="nw-btn nw-btn-lime h-[56px] text-[17px]">
              Udah segar, lanjut narik
            </button></form>
            <button type="button" onClick={() => setExtension((seconds) => seconds + LAMA)} className="nw-btn h-[52px] border border-white/15 bg-white/[.08] text-[16px] text-white hover:bg-white/15">
              Masih ngantuk, tambah istirahat
            </button>
          </div>
        </>
      )}
    </div>
  );
}
