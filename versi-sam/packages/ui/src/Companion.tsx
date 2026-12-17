'use client';

import React, { useState } from 'react';

export type CompanionMood =
  | 'segar'
  | 'lelah'
  | 'mengantuk'
  | 'minta-pulang'
  | 'tenang';

export interface CompanionProps {
  mood: CompanionMood;
  size?: 'sm' | 'md' | 'lg';
  caption?: string;
  extension?: 'svg' | 'png' | 'webp';
}

const MOOD_LABEL: Record<CompanionMood, string> = {
  segar: 'Siap & segar',
  lelah: 'Mulai lelah',
  mengantuk: 'Tanda mengantuk',
  'minta-pulang': 'Waktunya pulang',
  tenang: 'Tenang & lega',
};

const SIZE_CLASSES = {
  sm: 'h-16 w-16',
  md: 'h-24 w-24',
  lg: 'h-32 w-32',
};

/**
 * Komponen karakter pendamping.
 * Membaca gambar dari /public/companion/<mood>.<ext> (sementara placeholder SVG).
 */
export function Companion({
  mood,
  size = 'md',
  caption,
  extension = 'svg',
}: CompanionProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const label = caption ?? MOOD_LABEL[mood];
  const src = `/companion/${mood}.${extension}`;

  return (
    <figure className="inline-flex flex-col items-center gap-2 text-center">
      {!imgFailed ? (
        <img
          src={src}
          alt={`Karakter pendamping: ${label}`}
          onError={() => setImgFailed(true)}
          className={[
            'rounded-3xl object-contain',
            SIZE_CLASSES[size],
          ].join(' ')}
        />
      ) : (
        <div
          aria-label={`Karakter pendamping: ${label}`}
          className={[
            'flex items-center justify-center rounded-3xl border border-[#DFD8CA] bg-[#F4EFE6] text-[#123B2E]',
            SIZE_CLASSES[size],
          ].join(' ')}
        >
          <span className="px-2 text-xs font-bold">{label}</span>
        </div>
      )}

      <figcaption className="text-sm font-semibold text-[#42524B]">
        {label}
      </figcaption>
    </figure>
  );
}
