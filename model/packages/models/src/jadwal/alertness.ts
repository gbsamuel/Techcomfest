/**
 * Model kewaspadaan (Three-Process Model of Alertness, TPMA) — logika murni.
 * Dipakai Jadwal Waras untuk memperkirakan JAM RAWAN NGANTUK. Bukan AI; ini rumus dari riset.
 *
 * Sumber parameter (jangan diubah tanpa sumber):
 *  [A] Åkerstedt, Folkard & Portin (2004). Predictions from the three-process model of alertness.
 *      Aviat Space Environ Med 75(3, Suppl.):A75–83.
 *      - S (melek)  = (Sa − L)·e^(−0,0353·t) + L,  L = 2,4 (asimtot bawah), Sa = 14 (S saat bangun)
 *      - S' (tidur) = U − (U − Sr)·e^(−0,381·t),   U = 14,3 (asimtot atas), Sr = 7,96 (S saat tidur, default)
 *      - Pemulihan di bawah titik "rem" dibuat linear (tidak bisa pulih lebih cepat dari laju di titik itu)
 *      - C = M·cos((t − p)·π/12), M = 2,5
 *      - Kewaspadaan = S + C; skala 1–21: "3" sangat ngantuk, "14" sangat waspada,
 *        "7" ambang ngantuk (gerakan mata lambat pada EOG)
 *  [B] Ingre, Van Leeuwen, Klemets, Ullvetter, Hough, Kecklund, Karlsson & Åkerstedt (2014).
 *      Validating and extending the three process model of alertness in airline operations.
 *      PLOS ONE 9(10): e108679.
 *      - titik rem pemulihan bl = 12,2; g = log((ha − 14,0)/(ha − 7,96))/8 ≈ −0,3813
 *      - fase C per kronotipe: pagi 14,61 · menengah 15,28 · malam 15,95 · sangat malam 16,62 jam
 *        (default lama 16,8 dinilai kurang optimal pada data mereka)
 *      - model terbaik: S (dengan rem) + C (fase disesuaikan kronotipe); proses U & W tidak dipakai
 *        ("process W ... decreased goodness of fit")
 *      - konversi ke KSS (hasil validasi): KSS = 9,68 − 0,46 × kewaspadaan
 *      - ngantuk berat = KSS ≥ 7
 *
 * Catatan jujur: model divalidasi pada awak pesawat & studi laboratorium, BUKAN pengemudi ojol.
 * Hasilnya perkiraan pola rata-rata manusia → dikalibrasi tiap pagi dengan KSS laporan pengemudi.
 */

import { clockHour } from "../umum/clock";

export const TPM = Object.freeze({
  /** Asimtot atas S (ha / U). [A][B] */
  upper: 14.3,
  /** Asimtot bawah S (la / L). [A][B] */
  lower: 2.4,
  /** Laju turun S saat melek, per jam. [A][B] */
  wakeDecay: -0.0353,
  /** Laju pulih S saat tidur, per jam: log((14,3−14,0)/(14,3−7,96))/8. [B] (= 0,381 di [A]) */
  sleepRate: Math.log((14.3 - 14.0) / (14.3 - 7.96)) / 8,
  /** Titik rem: di bawah ini pemulihan linear. [B] */
  brake: 12.2,
  /** S saat mulai tidur (default bila tidak ada riwayat). [A] */
  sAtSleepDefault: 7.96,
  /** Amplitudo proses C. [A][B] */
  circadianAmplitude: 2.5,
  /** Ambang ngantuk pada skala kewaspadaan (EOG). [A] */
  sleepinessThreshold: 7,
});

export type Chronotype = "pagi" | "menengah" | "malam" | "sangat_malam";

/** Fase (puncak) proses C per kronotipe, jam desimal. [B] */
export const CIRCADIAN_PHASE: Record<Chronotype, number> = {
  pagi: 14.61,
  menengah: 15.28,
  malam: 15.95,
  sangat_malam: 16.62,
};

/** Konversi kewaspadaan → KSS (1–9), hasil validasi [B]. */
export function kssFromAlertness(alertness: number): number {
  return Math.max(1, Math.min(9, 9.68 - 0.46 * alertness));
}

/** Kebalikan konversi (untuk kalibrasi dengan KSS laporan pengemudi). */
export function alertnessFromKss(kss: number): number {
  return (9.68 - kss) / 0.46;
}

/** Ngantuk berat = KSS ≥ 7. [B] */
export const SEVERE_KSS = 7;

const HOUR = 3_600_000;

export interface SleepEpisode {
  start: Date;
  end: Date;
}

export interface AlertnessPoint {
  t: Date;
  /** Kewaspadaan (skala 1–21; makin tinggi makin waspada). */
  alertness: number;
  /** Perkiraan KSS (1–9; makin tinggi makin ngantuk). */
  kss: number;
  asleep: boolean;
  /** Komponen, untuk penjelasan & debug. */
  s: number;
  c: number;
}

export interface AlertnessOptions {
  chronotype: Chronotype;
  timeZoneOffsetMinutes?: number;
  /** Resolusi simulasi (menit). */
  stepMin: number;
  /**
   * Geser KSS hasil kalibrasi pagi (KSS laporan − KSS prediksi). Positif = lebih ngantuk dari perkiraan model.
   * Tanpa batas atas buatan (dulu +3 [asumsi]); skala KSS sendiri berakhir di 9.
   */
  kssOffset: number;
  maxKssOffset: number;
  /**
   * Waktu kalibrasi (laporan KSS pagi). Bila diisi, geseran memudar dengan waktu paruh
   * `kssOffsetHalfLifeH` — laporan ngantuk pagi tidak dianggap berlaku seharian.
   * KEPUTUSAN PRODUK: waktu paruh 4 jam tidak bersumber (tidak ada studi yang kami temukan tentang lamanya laporan
   * KSS pagi tetap berlaku); keselamatan tetap dijaga model S+C dan batas keras jadwal.
   * Bila tidak diisi, geseran konstan.
   */
  kssOffsetAt?: Date;
  kssOffsetHalfLifeH: number;
}

export const ALERTNESS_DEFAULTS: Readonly<AlertnessOptions> = Object.freeze({
  chronotype: "menengah",
  stepMin: 15,
  kssOffset: 0,
  maxKssOffset: Number.POSITIVE_INFINITY,
  kssOffsetHalfLifeH: 4,
});

/** Proses C pada jam tertentu. [A] */
export function circadian(d: Date, chronotype: Chronotype = "menengah", timeZoneOffsetMinutes?: number): number {
  const p = CIRCADIAN_PHASE[chronotype];
  return TPM.circadianAmplitude * Math.cos(((clockHour(d, timeZoneOffsetMinutes) - p) * Math.PI) / 12);
}

/** S setelah melek selama dtH jam. [A] */
export function sAfterWake(s0: number, dtH: number): number {
  return TPM.lower + (s0 - TPM.lower) * Math.exp(TPM.wakeDecay * dtH);
}

/** S setelah tidur selama dtH jam, dengan rem linear di bawah TPM.brake. [A][B] */
export function sAfterSleep(s0: number, dtH: number): number {
  let s = s0;
  let t = dtH;
  if (s < TPM.brake) {
    // Laju linear = laju eksponensial tepat di titik rem.
    const linRate = -TPM.sleepRate * (TPM.upper - TPM.brake);
    const tToBrake = (TPM.brake - s) / linRate;
    if (t <= tToBrake) return s + linRate * t;
    s = TPM.brake;
    t -= tToBrake;
  }
  return TPM.upper - (TPM.upper - s) * Math.exp(TPM.sleepRate * t);
}

/**
 * Simulasi kewaspadaan dari riwayat/rencana tidur.
 * - `sleeps`: episode tidur (masa lalu dan/atau rencana), boleh tidak urut.
 * - Simulasi dimulai di awal tidur pertama dengan S = 7,96 [A] — sebaiknya beri ≥2 malam riwayat
 *   supaya nilai awal tidak berpengaruh.
 * Mengembalikan titik-titik dari `from` sampai `to`.
 */
export function simulateAlertness(
  sleeps: readonly SleepEpisode[],
  from: Date,
  to: Date,
  options: Partial<AlertnessOptions> = {},
): AlertnessPoint[] {
  const o = { ...ALERTNESS_DEFAULTS, ...options };
  const eps = [...sleeps].filter((e) => e.end > e.start).sort((a, b) => +a.start - +b.start);
  const stepMs = o.stepMin * 60_000;
  const offset = Math.max(-o.maxKssOffset, Math.min(o.maxKssOffset, o.kssOffset));

  const asleepAt = (t: number) => eps.some((e) => t >= +e.start && t < +e.end);

  let t = eps.length ? Math.min(+eps[0]!.start, +from) : +from - 24 * HOUR;
  let s = eps.length && +eps[0]!.start <= +from ? TPM.sAtSleepDefault : 14; // [A] Sa=14 bila mulai dari bangun
  const out: AlertnessPoint[] = [];
  while (t <= +to) {
    const asleep = asleepAt(t);
    if (t >= +from) {
      const d = new Date(t);
      const c = circadian(d, o.chronotype, o.timeZoneOffsetMinutes);
      const alertness = s + c;
      const off =
        o.kssOffsetAt === undefined
          ? offset
          : t < +o.kssOffsetAt
            ? 0
            : offset * Math.pow(0.5, (t - +o.kssOffsetAt) / HOUR / o.kssOffsetHalfLifeH);
      out.push({ t: d, alertness, kss: Math.max(1, Math.min(9, kssFromAlertness(alertness) + off)), asleep, s, c });
    }
    const dtH = stepMs / HOUR;
    s = asleep ? sAfterSleep(s, dtH) : sAfterWake(s, dtH);
    t += stepMs;
  }
  return out;
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

/** Jendela waktu melek dengan perkiraan KSS ≥ ambang (bawaan 7 = ngantuk berat [B]). */
export function drowsyWindows(points: readonly AlertnessPoint[], kssThreshold = SEVERE_KSS): TimeWindow[] {
  const out: TimeWindow[] = [];
  let start: Date | null = null;
  let last: Date | null = null;
  for (const p of points) {
    const hit = !p.asleep && p.kss >= kssThreshold;
    if (hit && !start) start = p.t;
    if (!hit && start) {
      out.push({ start, end: p.t });
      start = null;
    }
    last = p.t;
  }
  if (start && last) out.push({ start, end: last });
  return out;
}

/**
 * Kalibrasi pagi: selisih KSS laporan pengemudi dengan perkiraan model saat itu.
 * Dipakai sebagai `kssOffset` (memudar, lihat kssOffsetHalfLifeH).
 */
export function morningKssOffset(points: readonly AlertnessPoint[], at: Date, reportedKss: number): number {
  let best: AlertnessPoint | null = null;
  for (const p of points) if (!best || Math.abs(+p.t - +at) < Math.abs(+best.t - +at)) best = p;
  return best ? reportedKss - best.kss : 0;
}

/**
 * Siap pakai untuk Cek Waras: dari riwayat tidur + KSS yang dilaporkan pada waktu `checkinAt`,
 * hasilkan opsi kalibrasi `{ kssOffset, kssOffsetAt }` untuk buildPlan / simulateAlertness.
 * Geseran hanya boleh ≥ 0 (menambah kewaspadaan) [vanDongen2003] dan memudar (waktu paruh 4 jam = keputusan produk).
 */
export function calibrationFromCheckin(
  sleeps: readonly SleepEpisode[],
  checkinAt: Date,
  reportedKss: number,
  options: Pick<Partial<AlertnessOptions>, "chronotype" | "timeZoneOffsetMinutes"> = {},
): { kssOffset: number; kssOffsetAt: Date } {
  const pts = simulateAlertness(sleeps, new Date(+checkinAt - 30 * 60_000), new Date(+checkinAt + 30 * 60_000), {
    chronotype: options.chronotype ?? ALERTNESS_DEFAULTS.chronotype,
    timeZoneOffsetMinutes: options.timeZoneOffsetMinutes,
    stepMin: 5,
  });
  const raw = morningKssOffset(pts, checkinAt, reportedKss);
  const max = ALERTNESS_DEFAULTS.maxKssOffset;
  // ATURAN KESELAMATAN: laporan pagi hanya boleh membuat jadwal LEBIH hati-hati.
  // Rasa ngantuk yang dilaporkan sendiri meremehkan dampak kurang tidur [vanDongen2003: kinerja terus turun
  // selama 14 hari pembatasan tidur, rasa ngantuk hampir datar] → "merasa segar" tidak menghapus zona rawan model.
  return { kssOffset: Math.max(0, Math.min(max, raw)), kssOffsetAt: checkinAt };
}
