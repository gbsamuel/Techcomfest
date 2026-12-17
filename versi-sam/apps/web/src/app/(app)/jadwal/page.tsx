'use client';

import { useState } from 'react';
import { KawanSays } from '@/components/nw/Brand';

type Kind = 'go' | 'rest' | 'warn' | 'home' | 'sleep';

const BESOK: { time: string; title: string; why: string; k: Kind }[] = [
  { time: '06.30', title: 'Mulai narik', why: '', k: 'go' },
  { time: '10.00', title: 'Istirahat 30 menit', why: 'Sudah hampir 4 jam di jalan.', k: 'rest' },
  { time: '13.00', title: 'Istirahat sampai 14.30', why: 'Jam rawan ngantukmu, dan biasanya lagi sepi.', k: 'warn' },
  { time: '16.00', title: 'Pulang', why: 'Satu jam lebih awal dari biasanya.', k: 'home' },
  { time: '21.30', title: 'Tidur', why: 'Biar dapat 8 jam sebelum mulai lagi.', k: 'sleep' },
];

const DOT: Record<Kind, string> = {
  go: 'bg-brand',
  rest: 'bg-white ring-[3px] ring-brand',
  warn: 'bg-[#F0A247] ring-[3px] ring-[#FFE2BC]',
  home: 'bg-brand',
  sleep: 'bg-faint',
};

const JAM = [9.5, 10, 8, 10.5, 7.5, 9, 0];
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const TINGGI = 15; // px per jam

function Besok() {
  return (
    <div className="nw-anim-in flex flex-col gap-4">
      <KawanSays mood="content" tone="lime" size={44}>
        Besok lebih santai, ya. Tiga hari ini kamu narik panjang dan tidurnya pendek.
      </KawanSays>
      <ol className="nw-glass rounded-[28px] px-5 py-3">
        {BESOK.map((it, i) => (
          <li key={it.time} className="flex gap-4">
            <p className="w-12 pt-[15px] text-[15px] font-bold tabular-nums text-ink-2">{it.time}</p>
            <div className="flex w-4 flex-col items-center">
              <span className={`mt-[19px] h-3 w-3 shrink-0 rounded-full ${DOT[it.k]}`} />
              {i < BESOK.length - 1 && <span className={`mt-1.5 flex-1 ${it.k === 'home' ? 'w-[3px] border-l-[3px] border-dotted border-faint' : 'nw-marka-v'}`} style={it.k === 'home' ? undefined : { background: 'repeating-linear-gradient(180deg,#123B2E 0 8px,transparent 8px 14px)' }} />}
            </div>
            <div className={`flex-1 py-3 ${i < BESOK.length - 1 ? 'border-b border-hair' : ''}`}>
              <p className="text-[17px] font-bold tracking-[-0.01em]">{it.title}</p>
              {it.why && <p className="mt-0.5 text-[14px] leading-[1.45] text-sub">{it.why}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Minggu() {
  return (
    <div className="nw-glass nw-anim-in flex flex-col gap-5 rounded-[28px] p-6">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[13px] font-medium text-sub">Total minggu ini</p>
          <p className="mt-0.5 text-[34px] font-extrabold tracking-[-0.03em] tabular-nums">
            54,5 <span className="text-[17px] font-semibold text-sub">jam</span>
          </p>
        </div>
        <span className="rounded-full bg-[#FFE2BC] px-3 py-1 text-[13px] font-bold text-[#4D3010]">3 hari lewat batas</span>
      </div>
      <div className="relative flex h-[200px] items-end gap-2.5">
        <span aria-hidden="true" className="nw-marka nw-marka-brand absolute inset-x-0 h-[3px] opacity-70" style={{ bottom: 8 * TINGGI + 22 }} />
        <span aria-hidden="true" className="absolute right-0 rounded-full bg-white/80 px-2 text-[11px] font-semibold text-brand" style={{ bottom: 8 * TINGGI + 28 }}>batas 8 jam</span>
        {JAM.map((h, i) => (
          <div key={HARI[i]} className="flex flex-1 flex-col items-center gap-1.5">
            <span
              className={`w-full origin-bottom rounded-[8px] ${h === 0 ? 'bg-fill' : h > 8 ? 'bg-brand' : 'bg-lime'}`}
              aria-label={`${HARI[i]}: ${h} jam`}
              style={{ height: Math.max(4, h * TINGGI), animation: `nw-grow .7s cubic-bezier(.2,.8,.2,1) ${(i * 0.05).toFixed(2)}s both` }}
            />
            <span className="text-[11px] font-semibold text-sub">{HARI[i]}</span>
          </div>
        ))}
      </div>
      <p className="rounded-2xl bg-mint px-4 py-3 text-[14px] leading-[1.5] text-ink-2">Tiga hari lewat batas, dan belum ada hari libur. Minggu depan coba ambil satu hari.</p>
    </div>
  );
}

export default function JadwalPage() {
  const [tab, setTab] = useState<'besok' | 'minggu'>('besok');
  const besok = tab === 'besok';

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:gap-6 lg:px-0 lg:pb-0 lg:pt-0">
      <div className="flex items-end justify-between px-1 lg:px-0">
        <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:text-[40px]">Jadwal</h1>
        <span className="text-[12px] text-faint">Data contoh</span>
      </div>

      <div className="relative grid grid-cols-2 rounded-full bg-fill p-[3px] lg:hidden" role="tablist">
        <span
          aria-hidden="true"
          className="absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-full bg-brand shadow-[0_6px_14px_-6px_rgba(18,59,46,.6)] transition-transform duration-300"
          style={{ transform: besok ? 'translateX(0)' : 'translateX(100%)', transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' }}
        />
        {(['besok', 'minggu'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            type="button"
            onClick={() => setTab(t)}
            className={`relative h-10 text-[14px] font-bold transition-colors ${tab === t ? 'text-white' : 'text-sub'}`}
          >
            {t === 'besok' ? 'Besok' : 'Minggu ini'}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <section className={besok ? '' : 'hidden lg:block'} aria-label="Jadwal besok">
          <h2 className="mb-3 hidden text-[19px] font-bold lg:block">Besok</h2>
          <Besok />
        </section>
        <section className={besok ? 'hidden lg:block' : ''} aria-label="Minggu ini">
          <h2 className="mb-3 hidden text-[19px] font-bold lg:block">Minggu ini</h2>
          <Minggu />
        </section>
      </div>
    </div>
  );
}
