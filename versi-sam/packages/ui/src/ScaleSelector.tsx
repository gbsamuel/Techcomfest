import React from 'react';

export interface ScaleOption {
  value: number;
  label: string;
}

/**
 * Skala kantuk Karolinska Sleepiness Scale (KSS 1-9, Åkerstedt & Gillberg 1990).
 * TODO: perlu dicek terjemahan resmi bahasa Indonesia yang tervalidasi.
 */
export const DEFAULT_KSS_OPTIONS: ScaleOption[] = [
  { value: 1, label: 'Sangat segar & siaga' },
  { value: 2, label: 'Sangat terjaga' },
  { value: 3, label: 'Terjaga' },
  { value: 4, label: 'Cukup terjaga' },
  { value: 5, label: 'Biasa (tidak segar, tidak mengantuk)' },
  { value: 6, label: 'Mulai muncul tanda mengantuk' },
  { value: 7, label: 'Mengantuk, masih bisa tahan tanpa usaha' },
  { value: 8, label: 'Mengantuk, perlu usaha keras tetap terjaga' },
  { value: 9, label: 'Sangat mengantuk, berjuang melawan tidur' },
];

/**
 * Skala suasana hati 1-5 sesuai docs/NARIK-WARAS-FINAL.md bagian 7.1.
 */
export const DEFAULT_MOOD_OPTIONS: ScaleOption[] = [
  { value: 1, label: 'Tenang' },
  { value: 2, label: 'Cukup tenang' },
  { value: 3, label: 'Biasa' },
  { value: 4, label: 'Agak tertekan' },
  { value: 5, label: 'Sangat tertekan' },
];

function FaceGlyph({ level, total }: { level: number; total: number }) {
  const ratio = (level - 1) / Math.max(1, total - 1);
  // 0 = sangat segar, 1 = sangat mengantuk / tertekan
  const eyeRy = ratio < 0.35 ? 2 : ratio < 0.7 ? 1.2 : 0.6;
  const mouthPath =
    ratio < 0.35
      ? 'M8.5 14.5 Q12 17.5 15.5 14.5'
      : ratio < 0.65
        ? 'M8.5 15.2 L15.5 15.2'
        : 'M8.5 16.5 Q12 13.8 15.5 16.5';

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-7 w-7 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="9" cy="10" rx="1.2" ry={eyeRy} fill="currentColor" stroke="none" />
      <ellipse cx="15" cy="10" rx="1.2" ry={eyeRy} fill="currentColor" stroke="none" />
      <path strokeLinecap="round" d={mouthPath} />
    </svg>
  );
}

export interface ScaleSelectorProps {
  mode: 'kss' | 'mood';
  value: number | null;
  onChange: (value: number) => void;
  options?: ScaleOption[];
  legend?: string;
}

export function ScaleSelector({
  mode,
  value,
  onChange,
  options,
  legend,
}: ScaleSelectorProps) {
  const items =
    options ?? (mode === 'kss' ? DEFAULT_KSS_OPTIONS : DEFAULT_MOOD_OPTIONS);
  const defaultLegend =
    mode === 'kss' ? 'Seberapa mengantuk kamu sekarang?' : 'Gimana perasaanmu pagi ini?';

  return (
    <fieldset className="space-y-3">
      <legend className="text-base font-bold text-[#123B2E]">
        {legend ?? defaultLegend}
      </legend>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {items.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.value)}
              className={[
                'flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123B2E]',
                selected
                  ? 'border-[#123B2E] bg-[#123B2E] text-[#FAF7F2] shadow-sm'
                  : 'border-[#DFD8CA] bg-white text-[#17231E] hover:bg-[#EFE9DD]',
              ].join(' ')}
            >
              <FaceGlyph level={opt.value} total={items.length} />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-bold">
                  {opt.value}. {opt.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
