import React from 'react';

export type StatusColor = 'green' | 'yellow' | 'red';

export interface StatusBadgeProps {
  status: StatusColor;
  label?: string;
  size?: 'sm' | 'md';
}

const STATUS_META: Record<
  StatusColor,
  { defaultLabel: string; containerClass: string }
> = {
  green: {
    defaultLabel: 'Siap Narik',
    containerClass: 'border-[#226A45]/40 bg-[#E7F4EC] text-[#134A2E]',
  },
  yellow: {
    defaultLabel: 'Istirahat Dulu',
    containerClass: 'border-[#9E6B08]/40 bg-[#FDF3DA] text-[#5E3E02]',
  },
  red: {
    defaultLabel: 'Jangan Berkendara Dulu',
    containerClass: 'border-[#B42E24]/40 bg-[#FBEAE8] text-[#7D1B14]',
  },
};

function StatusIcon({ status }: { status: StatusColor }) {
  if (status === 'green') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="h-4 w-4 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (status === 'yellow') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="h-4 w-4 shrink-0" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v5m0 3.5h.01" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="h-4 w-4 shrink-0" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v5m0 3.5h.01" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.3 4.3 3.4 16.5A2 2 0 0 0 5.1 19.5h13.8a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" />
    </svg>
  );
}

/**
 * Badge khusus status Indeks Waras (hijau / kuning / merah).
 * Jangan dipakai untuk dekorasi; selalu tampil dengan teks + ikon.
 */
export function StatusBadge({ status, label, size = 'md' }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  const sizeClass =
    size === 'sm' ? 'px-3 py-1 text-sm' : 'px-4 py-1.5 text-base';

  return (
    <span
      className={[
        'inline-flex items-center gap-2 rounded-full border font-bold',
        meta.containerClass,
        sizeClass,
      ].join(' ')}
    >
      <StatusIcon status={status} />
      <span>{label ?? meta.defaultLabel}</span>
    </span>
  );
}
