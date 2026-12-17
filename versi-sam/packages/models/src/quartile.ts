import type { BusyLabel } from './types.js';

export interface BlockRateInput {
  id?: string | number;
  orderCount: number;
  durationMinutes: number;
  userLabel?: BusyLabel | null;
  hourOfDay?: number;
}

export interface LabeledBlock extends BlockRateInput {
  ordersPerHour: number;
  computedLabel: BusyLabel;
  labelSource: 'user' | 'quartile';
}

export const MIN_BLOCKS_FOR_QUARTILE = 8;

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

/**
 * Menghitung label Ramai / Biasa / Sepi memakai kuartil pribadi
 * (25% teratas = Ramai, 25% terbawah = Sepi, sisanya = Biasa).
 * Minggu pertama (< 8 blok riwayat): memakai pilihan pengemudi.
 */
export function classifyBlocksByQuartile(
  blocks: BlockRateInput[]
): LabeledBlock[] {
  const withRates = blocks.map((b) => {
    const hours = Math.max(0.25, b.durationMinutes / 60);
    return {
      ...b,
      ordersPerHour: Number((b.orderCount / hours).toFixed(2)),
    };
  });

  const useQuartile = withRates.length >= MIN_BLOCKS_FOR_QUARTILE;

  if (!useQuartile) {
    return withRates.map((b) => ({
      ...b,
      computedLabel: b.userLabel ?? 'biasa',
      labelSource: 'user',
    }));
  }

  const sortedRates = [...withRates]
    .map((b) => b.ordersPerHour)
    .sort((a, b) => a - b);

  const q25 = quantile(sortedRates, 0.25);
  const q75 = quantile(sortedRates, 0.75);

  return withRates.map((b) => {
    let label: BusyLabel = 'biasa';
    if (q75 > q25) {
      if (b.ordersPerHour >= q75) {
        label = 'ramai';
      } else if (b.ordersPerHour <= q25) {
        label = 'sepi';
      }
    } else if (b.userLabel) {
      label = b.userLabel;
    }

    return {
      ...b,
      computedLabel: label,
      labelSource: 'quartile',
    };
  });
}

/**
 * Mengambil daftar jam ramai pribadi (0..23) dari gabungan blok ramai dan Garis Waktu Ramai.
 */
export function extractPersonalBusyHours(params: {
  blocks: LabeledBlock[];
  busyHourTaps: Array<{ hourOfDay: number; isBusy: boolean }>;
}): number[] {
  const hourScores = new Map<number, number>();

  for (const b of params.blocks) {
    if (b.hourOfDay === undefined) continue;
    const delta =
      b.computedLabel === 'ramai' ? 2 : b.computedLabel === 'sepi' ? -1 : 0;
    hourScores.set(b.hourOfDay, (hourScores.get(b.hourOfDay) ?? 0) + delta);
  }

  for (const tap of params.busyHourTaps) {
    if (tap.isBusy) {
      hourScores.set(tap.hourOfDay, (hourScores.get(tap.hourOfDay) ?? 0) + 1.5);
    }
  }

  return Array.from(hourScores.entries())
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([hour]) => hour);
}
