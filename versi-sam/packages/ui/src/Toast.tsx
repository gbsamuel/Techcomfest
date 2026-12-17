import React from 'react';

export type ToastTone = 'info' | 'warning' | 'calm';

export interface ToastProps {
  message: string;
  detail?: string;
  tone?: ToastTone;
  onDismiss?: () => void;
}

const TONE_CLASSES: Record<ToastTone, string> = {
  info: 'border-[#123B2E]/30 bg-[#123B2E] text-[#FAF7F2]',
  warning: 'border-[#9E6B08]/40 bg-[#FDF3DA] text-[#5E3E02]',
  calm: 'border-[#BBD4E8] bg-[#EAF3FA] text-[#163C59]',
};

export function Toast({
  message,
  detail,
  tone = 'info',
  onDismiss,
}: ToastProps) {
  return (
    <div
      role={tone === 'warning' ? 'alert' : 'status'}
      className={[
        'flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 shadow-sm',
        TONE_CLASSES[tone],
      ].join(' ')}
    >
      <div className="min-w-0">
        <p className="text-base font-semibold">{message}</p>
        {detail && <p className="mt-0.5 text-sm opacity-90">{detail}</p>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-12 shrink-0 rounded-full border border-current/30 px-4 text-sm font-semibold hover:opacity-85"
        >
          Tutup
        </button>
      )}
    </div>
  );
}
