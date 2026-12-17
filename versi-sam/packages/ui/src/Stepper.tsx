import React from 'react';

export interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (nextValue: number) => void;
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 999,
  step = 1,
  unit,
  onChange,
}: StepperProps) {
  const canDecrement = value - step >= min;
  const canIncrement = value + step <= max;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DFD8CA] bg-white px-4 py-3">
      <div>
        <p className="text-base font-semibold text-[#17231E]">{label}</p>
        {unit && <p className="text-sm text-[#42524B]">Satuan: {unit}</p>}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => canDecrement && onChange(value - step)}
          disabled={!canDecrement}
          aria-label={`Kurangi ${label}`}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-[#123B2E] bg-[#FAF7F2] text-xl font-bold text-[#123B2E] transition-colors hover:bg-[#EAE3D5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>

        <span
          aria-live="polite"
          className="min-w-14 text-center text-xl font-bold tabular-nums text-[#123B2E]"
        >
          {value}
        </span>

        <button
          type="button"
          onClick={() => canIncrement && onChange(value + step)}
          disabled={!canIncrement}
          aria-label={`Tambah ${label}`}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#123B2E] text-xl font-bold text-[#FAF7F2] transition-colors hover:bg-[#1B4E3E] disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}
