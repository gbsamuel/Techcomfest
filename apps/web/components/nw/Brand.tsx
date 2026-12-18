import React from 'react';
import { Orb, type OrbMood, type OrbTone } from './Orb';

/** Lambang Narik Waras: helm dari samping, kacanya tersenyum. */
export function HelmMark({ light = false, size = 28 }: { light?: boolean; size?: number }) {
  return (
    <svg viewBox="12 22 178 146" height={size} width={Math.round(size * 1.22)} className="shrink-0" aria-hidden="true">
      <path d="M116 96h60c5 0 8 3 8 8 0 27-13 46-37 51l-23 5c-5 1-8-2-8-7z" fill="#CFEA5A" />
      <path d="M18 112C18 62 56 28 104 28c36 0 66 20 76 50 2 6-2 10-8 10h-50c-9 0-14 5-14 14v42c0 5-3 8-8 8H56c-24 0-38-16-38-40z" fill={light ? '#F7F9EF' : '#123B2E'} />
      <path d="M48 100c4-24 20-41 46-46" fill="none" stroke="#2F8F6B" strokeWidth="12" strokeLinecap="round" />
      <path d="M134 123q12 11 24 0" fill="none" stroke="#123B2E" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}

/** Logo Narik Waras: helm + nama. */
export function Logo({ light = false, size = 28 }: { light?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <HelmMark size={size} light={light} />
      <span className="leading-none">
        <span className={`text-[18px] font-extrabold tracking-[-0.03em] ${light ? 'text-white' : 'text-brand'}`}>Narik Waras</span>
      </span>
    </span>
  );
}

/** Kawan Waras bicara: karakter dengan gelembung ucapan. */
export function KawanSays({
  children,
  tone = 'lime',
  mood,
  size = 48,
  dark = false,
  className = '',
}: {
  children: React.ReactNode;
  tone?: OrbTone;
  mood?: OrbMood;
  size?: number;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      <Orb size={size} tone={tone} face={mood ?? true} className="mt-1" />
      <div
        className={`nw-bubble min-w-0 flex-1 rounded-[20px] px-4 py-3 text-[15px] leading-[1.5] ${
          dark ? 'border border-white/10 bg-white/10 text-white' : 'border border-white/80 bg-white/80 text-ink shadow-[0_10px_24px_-16px_rgba(18,59,46,.3)]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Kawan Waras naik motor (gambar sendiri, SVG). Menghadap kanan; roda menyentuh tepi bawah.
 * Lebar = width, tinggi = width * 0.8.
 */
export function KawanMotor({ width = 64, tone = 'lime', mood = 'happy' }: { width?: number; tone?: OrbTone; mood?: OrbMood }) {
  const h = Math.round(width * 0.8);
  const orb = Math.round(width * 0.46);
  return (
    <span className="relative inline-block" style={{ width, height: h }}>
      {/* pengendara: duduk di jok, sedikit condong ke depan */}
      <span className="absolute" style={{ left: width * 0.2, top: 0 }}>
        <span className="block" style={{ animation: 'nw-float 0.9s ease-in-out infinite alternate' }}>
          <Orb size={orb} tone={tone} face={mood} />
        </span>
      </span>
      <svg viewBox="0 0 64 51" width={width} height={h} className="absolute inset-0" aria-hidden="true">
        {/* garis kecepatan */}
        <g stroke="#9AA7A1" strokeWidth="1.6" strokeLinecap="round" opacity=".7">
          <path d="M0 30h5M1 36h4" />
        </g>
        {/* bodi skuter */}
        <path d="M8 40c0-7 5-11 12-11h12c3 0 4.5 2 6 5l2 3h5l3.5-17h4l-3.2 17.5c3.4.9 5.7 3 6.7 5.5H8z" fill="#1F7A5C" />
        <path d="M14 29.5h19c1.8 0 2.8 1 2.8 2.3H13.2c0-1.3.4-2.3.8-2.3z" fill="#123B2E" />
        {/* stang & lampu */}
        <path d="M47.5 21.5l7-1.6" stroke="#123B2E" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="54.5" cy="27.5" r="2.2" fill="#CFEA5A" />
        {/* roda */}
        <g>
          <circle cx="16" cy="43" r="7.2" fill="#123B2E" />
          <circle cx="16" cy="43" r="2.6" fill="#CFEA5A" />
          <circle cx="51" cy="43" r="7.2" fill="#123B2E" />
          <circle cx="51" cy="43" r="2.6" fill="#CFEA5A" />
        </g>
      </svg>
    </span>
  );
}
