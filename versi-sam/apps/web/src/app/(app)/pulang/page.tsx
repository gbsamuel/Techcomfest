'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Orb } from '@/components/nw/Orb';
import { KawanMotor, KawanSays } from '@/components/nw/Brand';
import { useLocal, useNow } from '@/components/nw/useLocal';
import { tandaiSesiNarik } from '@/components/nw/pushHp';

// Pulang Tenang (dokumen 7.2): rekap tanpa uang, napas 30 detik, kalimat penutup, lalu aplikasi diam.
const REKAP = [
  { label: 'Narik', value: '8 j 20 m', bg: 'bg-lime', fg: 'text-brand', sub: 'text-brand/70' },
  { label: 'Istirahat', value: '1 j 10 m', bg: 'bg-[#DDEBF7]', fg: 'text-[#1E4568]', sub: 'text-[#1E4568]/70' },
  { label: 'Tenaga', value: 'Mulai turun', bg: 'bg-[#FFE2BD]', fg: 'text-[#4D3010]', sub: 'text-[#4D3010]/70' },
  { label: 'Pikiran', value: 'Lebih ringan', bg: 'bg-mint', fg: 'text-brand', sub: 'text-brand/70' },
];
const NAPAS_DETIK = 30;

function resetHari() {
  for (const k of ['narik-mulai', 'istirahat-mulai', 'cek-kss', 'cek-tidur', 'cek-mood', 'cek-pemicu', 'cek-berat']) {
    window.localStorage.removeItem('nw:' + k);
  }
  void tandaiSesiNarik(null);
}

/** Adegan senja: jalan pulang dengan Kawan Waras bermotor menuju rumah (gambar sendiri, SVG). */
function Senja() {
  return (
    <div aria-hidden="true" className="relative h-[300px] w-full overflow-hidden lg:h-[340px]">
      <svg viewBox="0 0 800 340" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="langit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3B3F6B" />
            <stop offset=".45" stopColor="#C9718A" />
            <stop offset=".8" stopColor="#F6B48A" />
            <stop offset="1" stopColor="#FAD9B5" />
          </linearGradient>
          <radialGradient id="matahari" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#FFE9A8" />
            <stop offset=".6" stopColor="#FFC56B" />
            <stop offset="1" stopColor="#FFC56B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="340" fill="url(#langit)" />
        {[[90, 40], [170, 80], [320, 30], [520, 60], [650, 28], [730, 90]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 2 ? 1.4 : 2} fill="#fff" opacity=".8" style={{ animation: `nw-live ${2 + (i % 3)}s ease-in-out ${i * 0.4}s infinite` }} />
        ))}
        <circle cx="560" cy="230" r="110" fill="url(#matahari)" />
        <circle cx="560" cy="230" r="46" fill="#FFE3A0" />
        {/* bukit */}
        <path d="M0 250 C 140 200 260 215 400 240 S 650 205 800 232 V340 H0z" fill="#2C5A4A" />
        <path d="M0 280 C 160 250 300 262 460 276 S 700 255 800 268 V340 H0z" fill="#1B4E3E" />
        {/* rumah dengan jendela menyala */}
        <g transform="translate(640 214)">
          <path d="M0 26 L26 4 L52 26 V62 H0z" fill="#F3E6DC" />
          <path d="M-6 28 L26 0 L58 28" fill="none" stroke="#7A3E4E" strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="9" y="34" width="14" height="13" rx="2" fill="#FFD36B" />
          <rect x="31" y="38" width="12" height="24" rx="2" fill="#7A3E4E" />
        </g>
        {/* jalan pulang */}
        <path d="M-20 318 C 200 300 420 300 660 278" fill="none" stroke="#123B2E" strokeWidth="30" strokeLinecap="round" />
        <path d="M-20 318 C 200 300 420 300 660 278" fill="none" stroke="#CFEA5A" strokeWidth="3" strokeDasharray="14 12" style={{ animation: 'nw-dash 1.6s linear infinite' }} />
      </svg>
      <span className="absolute bottom-[26px] left-[38%] -translate-x-1/2" style={{ transform: 'translateX(-50%) rotate(-3deg)' }}>
        <KawanMotor width={78} tone="dusk" mood="content" />
      </span>
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#F3E6DC] to-transparent" />
    </div>
  );
}

export default function PulangPage() {
  const [mulai, setMulai] = useState<number | null>(null);
  // Jam berangkat diatur di Profil (dokumen: Profil → jam berangkat), jadi ikut juga untuk yang narik malam.
  const [berangkat] = useLocal<string>('jam-berangkat', '06:30');
  const now = useNow(250);

  const lewat = mulai !== null ? Math.max(0, (now - mulai) / 1000) : 0;
  const sisa = Math.max(0, Math.ceil(NAPAS_DETIK - lewat));
  const selesai = mulai !== null && sisa === 0;
  const tarik = Math.floor(lewat / 4) % 2 === 0;

  useEffect(() => {
    if (selesai) navigator.vibrate?.(200);
  }, [selesai]);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#F3E6DC]">
      <Senja />

      <div className="relative -mt-6 flex flex-1 flex-col rounded-t-[32px] bg-[#F3E6DC] px-5 pb-8 pt-7 lg:px-[calc(50%-260px)]">
        <span className="self-start rounded-full bg-[#7A3E4E] px-3 py-1.5 text-[13px] font-bold text-white">Pulang Tenang</span>
        <h1 className="mt-4 px-1 text-[36px] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#3B2230]">Hari ini udah cukup.</h1>
        <p className="mt-2 px-1 text-[17px] leading-[1.45] text-[#6B4B57]">Pulang, makan, tidur. Narik lagi jam {berangkat.replace(':', '.')}.</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          {REKAP.map((r) => (
            <div key={r.label} className={`rounded-[22px] px-5 py-4 ${r.bg}`}>
              <p className={`text-[13px] font-semibold ${r.sub}`}>{r.label}</p>
              <p className={`mt-1 text-[20px] font-extrabold tracking-[-0.02em] ${r.fg}`}>{r.value}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 px-1 text-[12px] text-[#6B4B57]/70">Data contoh</p>

        {/* Napas 30 detik */}
        <section aria-label="Napas 30 detik" className="mt-5 flex items-center gap-4 rounded-[24px] bg-[#3B2230] p-4 text-white">
          <span className="grid h-[72px] w-[72px] shrink-0 place-items-center">
            {mulai !== null && !selesai ? (
              <Orb key={mulai} size={68} tone="dusk" face="calm" breathe />
            ) : (
              <Orb size={56} tone="dusk" face={selesai ? 'content' : 'calm'} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold" aria-live="polite">
              {mulai === null ? 'Napas 30 detik' : selesai ? 'Udah lebih lega?' : tarik ? 'Tarik napas…' : 'Buang lebih lama…'}
            </p>
            <p className="text-[13px] text-white/65 tabular-nums">{mulai === null ? 'Lepasin capek hari ini.' : selesai ? 'Selesai.' : `${sisa} detik`}</p>
          </div>
          <button
            type="button"
            onClick={() => setMulai(mulai !== null && !selesai ? null : Date.now())}
            className="nw-btn h-11 shrink-0 bg-[#F6B48A] px-4 text-[14px] text-[#3B2230]"
          >
            {mulai === null ? 'Mulai' : selesai ? 'Ulangi' : 'Berhenti'}
          </button>
        </section>

        <div className="flex-1" />
        <KawanSays tone="dusk" mood="content" size={44} className="mt-6">
          <p className="font-semibold">Makasih udah jaga badan hari ini. Sampai besok, ya!</p>
        </KawanSays>
        <Link href="/beranda" onClick={resetHari} className="nw-btn mt-4 h-[56px] bg-[#3B2230] text-[17px] text-white">
          Sampai besok
        </Link>
        <p className="mt-3 text-center text-[13px] text-[#6B4B57]">Aplikasi nggak ganggu sampai jam tidur.</p>
      </div>
    </div>
  );
}
