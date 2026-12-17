import type { DeviceType } from './types.js';

/**
 * Parameter PVT-B diambil dari Basner, Mollicone & Dinges (2011):
 * "Validity and sensitivity of a brief psychomotor vigilance test (PVT-B)
 *  to total and partial sleep deprivation", Acta Astronautica.
 */
export const PVT_B_DURATION_MS = 180_000; // 3 menit
export const PVT_B_MIN_ISI_MS = 1_000; // jeda minimum antar-stimulus: 1 detik
export const PVT_B_MAX_ISI_MS = 4_000; // jeda maksimum antar-stimulus: 4 detik
export const PVT_B_LAPSE_MS = 355; // ambang lapse PVT-B: >= 355 ms
export const PVT_B_FALSE_START_MS = 100; // respons < 100 ms atau sebelum stimulus = false start

export interface PvtTrialInput {
  rtMs: number;
  premature?: boolean;
}

export interface PvtSummary {
  deviceType: DeviceType;
  medianRtMs: number;
  lapses: number;
  falseStarts: number;
  trials: number;
  rtStdMs: number;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Menghitung ringkasan hasil Tes Reaksi PVT-B (Basner dkk. 2011).
 */
export function summarizePvtTrials(
  trials: PvtTrialInput[],
  deviceType: DeviceType
): PvtSummary {
  let falseStarts = 0;
  let lapses = 0;
  const validRts: number[] = [];

  for (const trial of trials) {
    if (trial.premature || trial.rtMs < PVT_B_FALSE_START_MS) {
      falseStarts += 1;
      continue;
    }
    validRts.push(trial.rtMs);
    if (trial.rtMs >= PVT_B_LAPSE_MS) {
      lapses += 1;
    }
  }

  return {
    deviceType,
    medianRtMs: Math.round(median(validRts)),
    lapses,
    falseStarts,
    trials: trials.length,
    rtStdMs: Math.round(standardDeviation(validRts)),
  };
}
