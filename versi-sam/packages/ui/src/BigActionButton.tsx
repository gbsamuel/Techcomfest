import React from 'react';

export type DriverActionPhase =
  | 'need_checkin'
  | 'ready_to_ride'
  | 'riding'
  | 'close_day';

export interface BigActionButtonProps {
  phase: DriverActionPhase;
  customLabel?: string;
  customHint?: string;
  onClick?: () => void;
  disabled?: boolean;
}

const PHASE_COPY: Record<DriverActionPhase, { label: string; hint: string }> = {
  need_checkin: {
    label: 'Cek Waras dulu',
    hint: '±3 menit sebelum berangkat narik',
  },
  ready_to_ride: {
    label: 'Mulai Narik',
    hint: 'Aplikasi akan diam selama kamu di jalan',
  },
  riding: {
    label: 'Jeda / Selesai Narik',
    hint: 'Ketuk hanya setelah berhenti dengan aman',
  },
  close_day: {
    label: 'Tutup Hari Ini',
    hint: '±15 detik, semua boleh dilewati',
  },
};

export function BigActionButton({
  phase,
  customLabel,
  customHint,
  onClick,
  disabled = false,
}: BigActionButtonProps) {
  const copy = PHASE_COPY[phase];
  const isAccent = phase === 'need_checkin' || phase === 'ready_to_ride';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'flex min-h-16 w-full items-center justify-between gap-4 rounded-full px-6 py-4 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123B2E] disabled:cursor-not-allowed disabled:opacity-55',
        isAccent
          ? 'bg-[#F5B83D] text-[#123B2E] hover:bg-[#EAA928]'
          : 'bg-[#123B2E] text-[#FAF7F2] hover:bg-[#1B4E3E]',
      ].join(' ')}
    >
      <div>
        <span className="block text-lg font-bold tracking-tight">
          {customLabel ?? copy.label}
        </span>
        <span
          className={[
            'block text-sm',
            isAccent ? 'text-[#254439]' : 'text-[#D5E2DC]',
          ].join(' ')}
        >
          {customHint ?? copy.hint}
        </span>
      </div>
      <span
        className={[
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          isAccent ? 'bg-[#123B2E] text-[#FAF7F2]' : 'bg-[#F5B83D] text-[#123B2E]',
        ].join(' ')}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} className="h-5 w-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      </span>
    </button>
  );
}
