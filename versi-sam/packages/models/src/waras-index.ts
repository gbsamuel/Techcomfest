import { median } from './pvt.js';
import type { DeviceType, WarasColor } from './types.js';

/**
 * Konstanta "jauh lebih buruk dari garis dasar".
 * TODO: disetel dari data uji lapangan pengemudi Semarang.
 */
export const MIN_BASELINE_SAMPLES = 3;
export const MAX_BASELINE_DAYS = 7;
export const PVT_RT_WORSE_DELTA_MS = 60; // TODO: disetel dari data uji
export const PVT_LAPSES_WORSE_DELTA = 3; // TODO: disetel dari data uji
export const PERCLOS_MIN_WORSE_PCT = 12; // TODO: disetel dari data uji (persentase mata tertutup >80%)
export const PERCLOS_WORSE_DELTA_PCT = 6; // TODO: disetel dari data uji

export interface HistoricalCheckinSignal {
  deviceType: DeviceType;
  medianRtMs: number | null;
  lapses: number | null;
  perclos: number | null;
}

export interface PersonalBaseline {
  deviceType: DeviceType;
  sampleCount: number;
  ready: boolean;
  medianRtMs: number | null;
  rtSpreadMs: number | null;
  medianLapses: number | null;
  medianPerclos: number | null;
}

export interface WarasIndexInput {
  kss: number;
  mood: number | null;
  sleepHours: number;
  deviceType: DeviceType;
  medianRtMs: number | null;
  lapses: number | null;
  perclos: number | null;
  eyeAvailable: boolean;
  history: HistoricalCheckinSignal[];
}

export interface WarasIndexResult {
  color: WarasColor;
  baselineReady: boolean;
  pvtFarWorse: boolean;
  eyeFarWorse: boolean;
  reasons: string[];
  headline: string;
  guidance: string;
}

function computeMad(values: number[], center: number): number {
  if (values.length === 0) return 0;
  return median(values.map((v) => Math.abs(v - center)));
}

/**
 * Menghitung garis dasar pribadi dari maksimal 7 hari pertama, PER jenis perangkat.
 */
export function computePersonalBaseline(
  history: HistoricalCheckinSignal[],
  deviceType: DeviceType
): PersonalBaseline {
  const sameDevice = history
    .filter((item) => item.deviceType === deviceType)
    .slice(0, MAX_BASELINE_DAYS);

  const rts = sameDevice
    .map((h) => h.medianRtMs)
    .filter((v): v is number => v !== null && v > 0);
  const lapsesArr = sameDevice
    .map((h) => h.lapses)
    .filter((v): v is number => v !== null);
  const perclosArr = sameDevice
    .map((h) => h.perclos)
    .filter((v): v is number => v !== null);

  const ready = rts.length >= MIN_BASELINE_SAMPLES;
  const centerRt = rts.length > 0 ? median(rts) : null;

  return {
    deviceType,
    sampleCount: sameDevice.length,
    ready,
    medianRtMs: centerRt,
    rtSpreadMs: centerRt !== null ? computeMad(rts, centerRt) : null,
    medianLapses: lapsesArr.length > 0 ? median(lapsesArr) : null,
    medianPerclos: perclosArr.length > 0 ? median(perclosArr) : null,
  };
}

/**
 * Menghitung Indeks Waras (merah / kuning / hijau) persis sesuai docs/NARIK-WARAS-FINAL.md bagian 7.1:
 * - Merah: KSS >= 7, atau Tes Reaksi dan Cek Mata sama-sama jauh lebih buruk dari garis dasar.
 * - Kuning: KSS == 6, tidur < 6 jam, suasana hati 4-5, atau salah satu sinyal objektif jauh lebih buruk.
 * - Hijau: selain itu. Sebelum garis dasar terbentuk, hanya memakai KSS, tidur, suasana hati.
 */
export function evaluateWarasIndex(input: WarasIndexInput): WarasIndexResult {
  const baseline = computePersonalBaseline(input.history, input.deviceType);
  const reasons: string[] = [];

  let pvtFarWorse = false;
  let eyeFarWorse = false;

  if (baseline.ready) {
    if (
      input.medianRtMs !== null &&
      baseline.medianRtMs !== null
    ) {
      const allowedDelta = Math.max(
        PVT_RT_WORSE_DELTA_MS,
        (baseline.rtSpreadMs ?? 0) * 2.5
      );
      if (input.medianRtMs >= baseline.medianRtMs + allowedDelta) {
        pvtFarWorse = true;
      }
    }

    if (
      input.lapses !== null &&
      baseline.medianLapses !== null &&
      input.lapses >= baseline.medianLapses + PVT_LAPSES_WORSE_DELTA
    ) {
      pvtFarWorse = true;
    }

    if (
      input.eyeAvailable &&
      input.perclos !== null &&
      baseline.medianPerclos !== null
    ) {
      const eyeThreshold = Math.max(
        PERCLOS_MIN_WORSE_PCT,
        baseline.medianPerclos + PERCLOS_WORSE_DELTA_PCT
      );
      if (input.perclos >= eyeThreshold) {
        eyeFarWorse = true;
      }
    }
  }

  if (input.kss >= 7) {
    reasons.push(`Skala kantuk ${input.kss}/9 (mengantuk tinggi).`);
  } else if (input.kss === 6) {
    reasons.push('Skala kantuk 6/9 (mulai muncul tanda mengantuk).');
  }

  if (input.sleepHours < 6) {
    reasons.push(`Durasi tidur semalam ${input.sleepHours.toFixed(1)} jam (< 6 jam).`);
  }

  if (input.mood !== null && input.mood >= 4) {
    reasons.push('Suasana hati terasa tertekan pagi ini.');
  }

  if (pvtFarWorse) {
    reasons.push('Kecepatan reaksi melambat jauh dari garis dasarmu.');
  }

  if (eyeFarWorse) {
    reasons.push('Persentase mata tertutup lebih tinggi dari garis dasarmu.');
  }

  // Aturan Merah
  if (input.kss >= 7 || (baseline.ready && pvtFarWorse && eyeFarWorse)) {
    return {
      color: 'red',
      baselineReady: baseline.ready,
      pvtFarWorse,
      eyeFarWorse,
      reasons,
      headline: 'Jangan berkendara dulu',
      guidance:
        'Kondisimu menunjukkan tanda lelah/kantuk tinggi. Tidur singkat ±20 menit atau istirahat dulu sebelum menyentuh motor.',
    };
  }

  // Aturan Kuning
  if (
    input.kss === 6 ||
    input.sleepHours < 6 ||
    (input.mood !== null && input.mood >= 4) ||
    (baseline.ready && (pvtFarWorse || eyeFarWorse))
  ) {
    return {
      color: 'yellow',
      baselineReady: baseline.ready,
      pvtFarWorse,
      eyeFarWorse,
      reasons,
      headline: 'Istirahat 20 menit dulu',
      guidance:
        'Ada tanda lelah atau kurang tidur. Ambil jeda lebih sering hari ini dan rencanakan pulang lebih awal.',
    };
  }

  return {
    color: 'green',
    baselineReady: baseline.ready,
    pvtFarWorse,
    eyeFarWorse,
    reasons: reasons.length > 0 ? reasons : ['Kondisi kantuk, tidur, dan fokus terlihat baik pagi ini.'],
    headline: 'Kondisi siap narik',
    guidance:
      'Tetap jaga jeda minimal 30 menit setiap 4 jam narik dan patuhi jadwal istirahat.',
  };
}
