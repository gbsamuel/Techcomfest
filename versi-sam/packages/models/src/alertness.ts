import type { WarasColor } from './types.js';

/**
 * Three-Process Model of Alertness (Åkerstedt, Folkard & Portin 2004,
 * "Predictions from the three-process model of alertness",
 * Aviation, Space, and Environmental Medicine, 75(3 Suppl), A75–A83).
 *
 * Skala kewaspadaan internal: 1–21 (nilai lebih rendah = lebih mengantuk).
 * Parameter di bawah diambil langsung dari publikasi model:
 * - Upper asymptote U = 14.3
 * - Lower asymptote L = 2.4
 * - Wake decay rate d = 0.0353 / jam
 * - Sleep recovery rate g = 0.381 / jam
 * - Retiring baseline Sr = 7.96
 * - Circadian amplitude M = 2.5, acrophase p = 16.8
 * - Ultradian 12h amplitude Ua = 0.5, mesor = -0.5
 * - Sleep inertia Wc = -5.72, Wd = -1.51 (Ingre dkk. 2014 / Åkerstedt 2004)
 */
export const TPM_UPPER_ASYMPTOTE = 14.3;
export const TPM_LOWER_ASYMPTOTE = 2.4;
export const TPM_WAKE_RATE = 0.0353;
export const TPM_SLEEP_RATE = 0.381;
export const TPM_RETIRING_BASELINE = 7.96;
export const TPM_CIRCADIAN_AMPLITUDE = 2.5;
export const TPM_CIRCADIAN_ACROPHASE = 16.8;
export const TPM_ULTRADIAN_AMPLITUDE = 0.5;
export const TPM_ULTRADIAN_MESOR = -0.5;
// TODO: perlu dicek nilai pasti fase p_u (12-jam) dari lampiran paper Åkerstedt 2004
export const TPM_ULTRADIAN_ACROPHASE = 17.2;
export const TPM_INERTIA_INIT = -5.72;
export const TPM_INERTIA_DECAY = -1.51;

// Ambang zona rawan kantuk (skala 1-21 -> setara KSS >= 7).
// TODO: perlu dicek kesesuaian ambang terhadap data uji pengemudi Semarang.
export const TPM_DANGER_THRESHOLD = 7.0;

/**
 * Kalibrasi harian sederhana dari Indeks Waras pagi (menggeser kurva).
 * CATATAN: Pendekatan tim untuk kalibrasi pribadi, BUKAN bagian dari paper Åkerstedt 2004.
 */
export const MORNING_CALIBRATION_SHIFT: Record<WarasColor, number> = {
  green: 0,
  yellow: -1.0,
  red: -2.0,
};

export interface AlertnessInput {
  wakeHour: number; // jam bangun dalam jam desimal (mis. 5.5 = 05.30)
  sleepHours: number; // lama tidur semalam (jam)
  recentDailyWorkHours?: number[]; // jam kerja beberapa hari terakhir
  morningWarasColor?: WarasColor;
}

export interface AlertnessSlot {
  slotIndex: number; // 0..47 (per 30 menit)
  hourDecimal: number; // 0.0, 0.5, ..., 23.5
  timeLabel: string; // "00.00", "00.30", ...
  processS: number;
  processC: number;
  processU: number;
  processW: number;
  alertness: number; // skala 1-21
  isDangerZone: boolean;
}

export interface DangerZoneWindow {
  start: string;
  end: string;
  startSlot: number;
  endSlot: number;
}

export interface AlertnessCurveOutput {
  slots: AlertnessSlot[];
  dangerZones: DangerZoneWindow[];
  sleepDebtPenalty: number;
}

export function formatSlotTime(slotIndex: number): string {
  const totalMinutes = (slotIndex % 48) * 30;
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}.${mm}`;
}

/**
 * Menghitung kurva kewaspadaan 24 jam (48 slot x 30 menit) dan daftar zona rawan kantuk.
 */
export function computeAlertnessCurve(
  input: AlertnessInput
): AlertnessCurveOutput {
  const wakeHour = Math.max(0, Math.min(23.5, input.wakeHour));
  const sleepHours = Math.max(1, Math.min(14, input.sleepHours));

  // Penalti akumulatif sederhana jika rata-rata jam kerja beberapa hari terakhir > 8 jam
  // (pendekatan konservatif tim, bukan konstanta dari paper)
  const recent = input.recentDailyWorkHours ?? [];
  const excessHours = recent.reduce(
    (sum, h) => sum + Math.max(0, h - 8),
    0
  );
  const sleepDebtPenalty = Math.min(1.5, excessHours * 0.12);

  // S_a pada saat bangun dari persamaan pemulihan tidur: S' = U - (U - Sr) * e^(-0.381 * t_sleep)
  const retiringLevel = Math.max(
    TPM_LOWER_ASYMPTOTE,
    TPM_RETIRING_BASELINE - sleepDebtPenalty
  );
  const sAtWake =
    TPM_UPPER_ASYMPTOTE -
    (TPM_UPPER_ASYMPTOTE - retiringLevel) * Math.exp(-TPM_SLEEP_RATE * sleepHours);

  const calibrationShift = input.morningWarasColor
    ? MORNING_CALIBRATION_SHIFT[input.morningWarasColor]
    : 0;

  const slots: AlertnessSlot[] = [];

  for (let i = 0; i < 48; i++) {
    const t = i * 0.5;

    // Lama terjaga (t_aw) sejak jam bangun (wrap 24 jam untuk jam sebelum bangun)
    const hoursAwake = t >= wakeHour ? t - wakeHour : 24 - wakeHour + t;

    let processS: number;
    let processW = 0;

    if (t < wakeHour) {
      // Sebelum bangun: masih dalam fase pemulihan menuju sAtWake
      const hoursBeforeWake = wakeHour - t;
      const elapsedSleep = Math.max(0, sleepHours - hoursBeforeWake);
      processS =
        TPM_UPPER_ASYMPTOTE -
        (TPM_UPPER_ASYMPTOTE - retiringLevel) *
          Math.exp(-TPM_SLEEP_RATE * elapsedSleep);
    } else {
      // Selama terjaga: S = L + (Sa - L) * e^(-0.0353 * t_aw)
      processS =
        TPM_LOWER_ASYMPTOTE +
        (sAtWake - TPM_LOWER_ASYMPTOTE) *
          Math.exp(-TPM_WAKE_RATE * hoursAwake);

      // Inersia tidur W = Wc * e^(Wd * t_aw)
      processW = TPM_INERTIA_INIT * Math.exp(TPM_INERTIA_DECAY * hoursAwake);
    }

    const processC =
      TPM_CIRCADIAN_AMPLITUDE *
      Math.cos(((t - TPM_CIRCADIAN_ACROPHASE) * Math.PI) / 12);

    const processU =
      TPM_ULTRADIAN_MESOR +
      TPM_ULTRADIAN_AMPLITUDE *
        Math.cos(((t - TPM_ULTRADIAN_ACROPHASE) * Math.PI) / 6);

    const rawAlertness = processS + processC + processU + processW + calibrationShift;
    const alertness = Number(Math.max(1, Math.min(21, rawAlertness)).toFixed(2));
    const isDangerZone = alertness <= TPM_DANGER_THRESHOLD;

    slots.push({
      slotIndex: i,
      hourDecimal: t,
      timeLabel: formatSlotTime(i),
      processS: Number(processS.toFixed(2)),
      processC: Number(processC.toFixed(2)),
      processU: Number(processU.toFixed(2)),
      processW: Number(processW.toFixed(2)),
      alertness,
      isDangerZone,
    });
  }

  // Kelompokkan slot rawan yang berurutan menjadi jendela zona rawan (hanya di jam siang/narik 04.00-23.00;
  // jam tidur malam ditangani oleh aturan tidur >= 7 jam)
  const dangerZones: DangerZoneWindow[] = [];
  let activeStart: number | null = null;

  for (let i = 0; i < 48; i++) {
    const slot = slots[i];
    const isDaytimeOrEvening = slot.hourDecimal >= wakeHour && slot.hourDecimal <= 22.5;
    if (slot.isDangerZone && isDaytimeOrEvening) {
      if (activeStart === null) activeStart = i;
    } else if (activeStart !== null) {
      dangerZones.push({
        startSlot: activeStart,
        endSlot: i,
        start: formatSlotTime(activeStart),
        end: formatSlotTime(i),
      });
      activeStart = null;
    }
  }
  if (activeStart !== null) {
    dangerZones.push({
      startSlot: activeStart,
      endSlot: 48,
      start: formatSlotTime(activeStart),
      end: formatSlotTime(48),
    });
  }

  return {
    slots,
    dangerZones,
    sleepDebtPenalty: Number(sleepDebtPenalty.toFixed(2)),
  };
}
