import React from 'react';

export type OrbTone = 'ok' | 'lime' | 'sun' | 'warn' | 'stop' | 'calm' | 'idle' | 'dusk';
export type OrbMood = 'joy' | 'happy' | 'neutral' | 'worried' | 'sad' | 'tired' | 'sleepy' | 'calm' | 'content';

/** Warna badan: isi utama, pinggiran bawah yang lebih gelap, dan cahaya di bawahnya. */
const TONES: Record<OrbTone, { main: string; rim: string; glow: string }> = {
  ok: { main: '#93DEB3', rim: '#5DC18B', glow: 'rgba(60,170,110,.35)' },
  lime: { main: '#D2EA5C', rim: '#AECB2D', glow: 'rgba(160,195,40,.38)' },
  sun: { main: '#FFE27C', rim: '#F1C244', glow: 'rgba(230,180,50,.35)' },
  warn: { main: '#FFC883', rim: '#F0A247', glow: 'rgba(230,150,50,.35)' },
  stop: { main: '#FFA79C', rim: '#EE776B', glow: 'rgba(230,100,90,.35)' },
  calm: { main: '#AACFF8', rim: '#7DB0EE', glow: 'rgba(80,140,230,.35)' },
  idle: { main: '#E4E5EB', rim: '#C6C8D1', glow: 'rgba(120,120,135,.25)' },
  dusk: { main: '#FFCBA8', rim: '#F4A57B', glow: 'rgba(235,140,95,.35)' },
};

const INK = '#123B2E'; // warna wajah: mata, alis, mulut
const TONGUE = '#FF7F8E';
const BLUSH = '#FF8FA0';
const TEAR = '#5FB4FF';

/** Ekspresi bawaan untuk tiap warna kondisi. */
export const MOOD_OF: Record<OrbTone, OrbMood> = {
  ok: 'happy',
  lime: 'happy',
  sun: 'neutral',
  warn: 'tired',
  stop: 'sleepy',
  calm: 'calm',
  idle: 'neutral',
  dusk: 'content',
};

interface OrbProps {
  size?: number;
  tone?: OrbTone;
  /** true = ekspresi bawaan warna, atau sebutkan ekspresinya. Tanpa prop ini, bola polos. */
  face?: boolean | OrbMood;
  breathe?: boolean;
  shadow?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const L = 35;
const R = 65;
const EY = 49;

const stroke = (w: number) => ({ fill: 'none', stroke: INK, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

function Brows({ l, r, w = 7 }: { l: string; r: string; w?: number }) {
  return (
    <g className="nw-brow">
      <path d={l} {...stroke(w)} />
      <path d={r} {...stroke(w)} />
    </g>
  );
}

/** Mata terbuka: putih besar, pupil, dua titik kilau. */
function Eyes({ pupil = 8.5, dx = 1, dy = 2, sclera = 13, watery = false }: { pupil?: number; dx?: number; dy?: number; sclera?: number; watery?: boolean }) {
  return (
    <g className="nw-blink">
      <circle cx={L} cy={EY} r={sclera} fill="#fff" />
      <circle cx={R} cy={EY} r={sclera} fill="#fff" />
      <g className="nw-look">
        {[L, R].map((x) => (
          <g key={x}>
            <circle cx={x + dx} cy={EY + dy} r={pupil} fill={INK} />
            <circle cx={x + dx + pupil * 0.36} cy={EY + dy - pupil * 0.38} r={pupil * 0.34} fill="#fff" />
            <circle cx={x + dx - pupil * 0.38} cy={EY + dy + pupil * 0.4} r={pupil * 0.15} fill="#fff" />
            {watery && <path d={`M${x - sclera + 3} ${EY + 7} Q${x} ${EY + sclera + 1} ${x + sclera - 3} ${EY + 7}`} fill="none" stroke="#BFE3FF" strokeWidth="2.2" strokeLinecap="round" />}
          </g>
        ))}
      </g>
    </g>
  );
}

function Blush({ o = 0.45 }: { o?: number }) {
  return (
    <>
      <ellipse cx="20" cy="63" rx="7" ry="4" fill={BLUSH} opacity={o} />
      <ellipse cx="80" cy="63" rx="7" ry="4" fill={BLUSH} opacity={o} />
    </>
  );
}

function Face({ mood }: { mood: OrbMood }) {
  switch (mood) {
    case 'joy':
      return (
        <>
          <Brows l="M23 31 Q32 21 42 27" r="M58 27 Q68 21 77 31" />
          <path d="M24 52 Q35 38 46 52" {...stroke(6.5)} />
          <path d="M54 52 Q65 38 76 52" {...stroke(6.5)} />
          <path d="M37 61 H63 Q62 80 50 80 Q38 80 37 61 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M42 74 Q50 68 58 74 Q55 79.5 50 79.5 Q45 79.5 42 74 Z" fill={TONGUE} />
          <Blush o={0.55} />
        </>
      );
    case 'happy':
      return (
        <>
          <Brows l="M23 33 Q32 24 43 29" r="M57 29 Q68 24 77 33" />
          <Eyes />
          <path d="M42 64 H58 Q57 74 50 74 Q43 74 42 64 Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M45.5 70.5 Q50 67.5 54.5 70.5 Q53 73.6 50 73.6 Q47 73.6 45.5 70.5 Z" fill={TONGUE} />
          <Blush o={0.35} />
        </>
      );
    case 'neutral':
      return (
        <>
          <Brows l="M24 33 Q33 28 43 31" r="M57 31 Q67 28 76 33" />
          <Eyes />
          <path d="M44 68 Q50 71.5 56 68" {...stroke(4.5)} />
        </>
      );
    case 'worried':
      return (
        <>
          <Brows l="M24 34 Q33 33 42 27" r="M58 27 Q67 33 76 34" />
          <Eyes pupil={7.5} dy={3} />
          <path d="M41 71 q4.5 -4.5 9 0 t9 0" {...stroke(4.5)} />
          <path d="M83 22 q4.5 7 0 9.5 q-4.5 -2.5 0 -9.5 z" fill={TEAR} className="nw-sweat" />
        </>
      );
    case 'sad':
      return (
        <>
          <Brows l="M23 35 Q33 33 42 25" r="M58 25 Q67 33 77 35" />
          <Eyes pupil={9.5} dx={0} dy={-1} watery />
          <path d="M41 73 Q50 63 59 73" {...stroke(5)} />
          <g className="nw-tear">
            <path d="M72 60 q5 8.5 0 11.5 q-5 -3 0 -11.5 z" fill={TEAR} />
            <circle cx="70.6" cy="67.6" r="1.2" fill="#fff" opacity=".9" />
          </g>
        </>
      );
    case 'tired':
      return (
        <>
          <Brows l="M24 37 Q33 34 43 36" r="M57 36 Q67 34 76 37" w={6.5} />
          <g className="nw-blink">
            {[L, R].map((x) => (
              <g key={x}>
                <path d={`M${x - 13} 48 A13 13 0 0 0 ${x + 13} 48 Z`} fill="#fff" />
                <circle cx={x + 1} cy="54" r="6.5" fill={INK} />
                <circle cx={x + 3.4} cy="52.2" r="2" fill="#fff" />
                <path d={`M${x - 14} 48 H${x + 14}`} {...stroke(5)} />
              </g>
            ))}
          </g>
          <path d="M43 69 q3.5 -2.5 7 0 t7 0" {...stroke(4.5)} />
        </>
      );
    case 'sleepy':
      return (
        <>
          <Brows l="M25 37 Q33 34.5 42 37" r="M58 37 Q67 34.5 75 37" w={6} />
          <path d="M25 50 Q35 58 45 50" {...stroke(6)} />
          <path d="M55 50 Q65 58 75 50" {...stroke(6)} />
          <ellipse cx="50" cy="68" rx="4.5" ry="5.2" fill={INK} />
          <ellipse cx="50" cy="70" rx="2.6" ry="2" fill={TONGUE} />
          <Blush o={0.3} />
          <text x="77" y="27" fontSize="15" fontWeight="900" fill={INK} className="nw-z" fontFamily="system-ui, sans-serif">z</text>
          <text x="86" y="15" fontSize="10" fontWeight="900" fill={INK} className="nw-z nw-z-2" fontFamily="system-ui, sans-serif">z</text>
        </>
      );
    case 'calm':
      return (
        <>
          <Brows l="M24 35 Q33 31 43 34" r="M57 34 Q67 31 76 35" w={6} />
          <path d="M25 50 Q35 58 45 50" {...stroke(6)} />
          <path d="M55 50 Q65 58 75 50" {...stroke(6)} />
          <path d="M43 66 Q50 72 57 66" {...stroke(4.8)} />
          <Blush />
        </>
      );
    case 'content':
      return (
        <>
          <Brows l="M24 33 Q33 27 43 31" r="M57 31 Q67 27 76 33" w={6.5} />
          <path d="M25 53 Q35 41 45 53" {...stroke(6)} />
          <path d="M55 53 Q65 41 75 53" {...stroke(6)} />
          <path d="M41 64 Q50 74 59 64" {...stroke(5)} />
          <Blush o={0.55} />
        </>
      );
  }
}

const BODY_ANIM: Partial<Record<OrbMood, string>> = {
  joy: 'nw-bounce',
  happy: 'nw-bob',
  sleepy: 'nw-sway',
  sad: 'nw-droop',
};

/** Karakter bulat Narik Waras: gambar vektor penuh supaya tetap tajam saat diperbesar. */
export function Orb({ size = 56, tone = 'idle', face, breathe = false, shadow = false, className = '', style }: OrbProps) {
  const t = TONES[tone];
  const mood: OrbMood | null = face === true ? MOOD_OF[tone] : face ? face : null;
  return (
    <span
      aria-hidden="true"
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size, transition: 'width .45s cubic-bezier(.2,.8,.2,1), height .45s cubic-bezier(.2,.8,.2,1)', ...style }}
    >
      {shadow && (
        <span
          className="absolute left-1/2 -translate-x-1/2 rounded-full blur-[5px]"
          style={{ bottom: -size * 0.14, width: size * 0.6, height: size * 0.1, background: t.glow }}
        />
      )}
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="absolute inset-0 h-full w-full overflow-visible"
        shapeRendering="geometricPrecision"
        style={{ animation: breathe ? 'nw-breath 8s ease-in-out infinite' : undefined, transformOrigin: 'center' }}
      >
        <g className={mood ? BODY_ANIM[mood] : undefined}>
          {/* badan: pinggiran gelap, isi terang yang sedikit ke kiri atas, lalu kilau */}
          <circle cx="50" cy="50" r="46" fill={t.rim} style={{ transition: 'fill .5s ease' }} />
          <circle cx="47.6" cy="46.6" r="41.4" fill={t.main} style={{ transition: 'fill .5s ease' }} />
          <ellipse cx="33" cy="22" rx="13" ry="6.5" fill="#fff" opacity=".45" transform="rotate(-28 33 22)" />
          <circle cx="20.5" cy="33" r="2.6" fill="#fff" opacity=".5" />
          {mood && (
            <g key={mood} className="nw-face-in">
              <Face mood={mood} />
            </g>
          )}
        </g>
      </svg>
    </span>
  );
}
