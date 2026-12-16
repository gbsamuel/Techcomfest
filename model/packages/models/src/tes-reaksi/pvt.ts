/**
 * Tes Reaksi = PVT-B (Psychomotor Vigilance Test, versi singkat 3 menit).
 *
 * Semua fungsi di sini MURNI: tidak menyentuh DOM, waktu, atau database.
 * Pengukuran waktu nyata ada di hook `useReactionTest` (packages/hooks).
 *
 * Mengukur KEWASPADAAN / KANTUK, BUKAN stres. Hasilnya hanya masuk indikator Tenaga
 * (lihat NARIK-WARAS-FINAL.md bagian 7.1 dan 15).
 *
 * Sumber parameter: Basner, Mollicone & Dinges (2011), PVT-B; versi smartphone
 * Grant dkk. (2017). Nilai bertanda [cek] wajib dicocokkan ke naskah sebelum final.
 */
import { predictionThresholds } from "../umum/stats";

export interface PvtConfig {
  /** Durasi tes. PVT-B = 3 menit. */
  durationMs: number;
  /** Jeda acak sebelum stimulus muncul, batas bawah. [cek: 1–4 dtk] */
  isiMinMs: number;
  /** Jeda acak sebelum stimulus muncul, batas atas. [cek: 1–4 dtk] */
  isiMaxMs: number;
  /** Waktu reaksi >= nilai ini dihitung lapse. PVT-B: 355 ms. */
  lapseThresholdMs: number;
  /** Respons < nilai ini setelah stimulus dihitung false start. [cek: 100 ms] */
  falseStartThresholdMs: number;
  /** Kalau tidak ada respons sampai batas ini, stimulus ditutup dan dihitung lapse. [teknis] */
  timeoutMs: number;
  /** Lama umpan balik (angka ms) ditampilkan sebelum jeda berikutnya. [teknis] */
  feedbackMs: number;
  /**
   * Posisi titik. PVT-B asli memakai stimulus di posisi TETAP ("center").
   * "random" (permintaan tim, supaya tidak monoton) memindahkan titik ke posisi acak di
   * area tengah layar. Konsekuensi: waktu reaksi ikut memuat gerak mata mencari titik,
   * jadi tes ini disebut "berbasis PVT-B", bukan PVT-B murni. Garis dasar tetap pribadi,
   * jadi perbandingan hari-ke-hari tetap adil selama mode tidak diganti.
   */
  stimulusPlacement: "center" | "random";
  /** Untuk "random": jarak minimal dari tepi area ketuk (proporsi 0..0,5). [teknis] */
  stimulusMargin: number;
}

export const PVTB_DEFAULTS: Readonly<PvtConfig> = Object.freeze({
  durationMs: 180_000,
  isiMinMs: 1_000,
  isiMaxMs: 4_000,
  lapseThresholdMs: 355,
  falseStartThresholdMs: 100,
  timeoutMs: 30_000,
  feedbackMs: 500,
  stimulusPlacement: "random",
  stimulusMargin: 0.15,
});

export interface StimulusPosition {
  /** 0..1 dari kiri area ketuk (pusat titik). */
  x: number;
  /** 0..1 dari atas area ketuk (pusat titik). */
  y: number;
}

/**
 * Posisi titik berikutnya. "random": acak di [margin, 1−margin], dan tidak terlalu dekat
 * dengan posisi sebelumnya (supaya terasa benar-benar pindah). [teknis]
 */
export function drawStimulusPosition(
  rng: () => number,
  cfg: PvtConfig = PVTB_DEFAULTS,
  previous: StimulusPosition | null = null,
): StimulusPosition {
  if (cfg.stimulusPlacement === "center") return { x: 0.5, y: 0.5 };
  const m = Math.max(0, Math.min(0.45, cfg.stimulusMargin));
  const draw = () => ({ x: m + rng() * (1 - 2 * m), y: m + rng() * (1 - 2 * m) });
  let p = draw();
  for (let i = 0; i < 5 && previous && Math.hypot(p.x - previous.x, p.y - previous.y) < 0.2; i++) p = draw();
  return p;
}

export function resolveConfig(partial?: Partial<PvtConfig>): PvtConfig {
  const cfg = { ...PVTB_DEFAULTS, ...partial };
  if (cfg.isiMinMs <= 0 || cfg.isiMaxMs < cfg.isiMinMs) {
    throw new Error("Konfigurasi PVT tidak valid: isiMinMs > 0 dan isiMaxMs >= isiMinMs");
  }
  if (cfg.falseStartThresholdMs >= cfg.lapseThresholdMs) {
    throw new Error("Konfigurasi PVT tidak valid: falseStartThresholdMs harus < lapseThresholdMs");
  }
  if (cfg.timeoutMs < cfg.lapseThresholdMs) {
    throw new Error("Konfigurasi PVT tidak valid: timeoutMs harus >= lapseThresholdMs");
  }
  return cfg;
}

/** Jenis input. Garis dasar dibuat per jenis perangkat karena latensi layar/input berbeda. */
export type DeviceKind = "touch" | "mouse" | "pen" | "keyboard" | "unknown";

/**
 * - valid: bereaksi terhadap stimulus, di bawah ambang lapse
 * - lapse: bereaksi terhadap stimulus, >= ambang lapse
 * - timeout: tidak bereaksi sampai timeoutMs (dihitung sebagai lapse)
 * - false_start: menekan sebelum stimulus muncul, atau terlalu cepat setelahnya
 */
export type TrialOutcome = "valid" | "lapse" | "timeout" | "false_start";

export interface PvtTrial {
  /** Urutan kejadian dalam sesi, mulai 0. */
  index: number;
  /** Jeda yang dipakai sebelum stimulus ini. */
  isiMs: number;
  /** Waktu reaksi dari stimulus tampil. null bila menekan sebelum stimulus tampil. */
  rtMs: number | null;
  outcome: TrialOutcome;
  /** Posisi titik saat itu (null untuk false start sebelum titik tampil). */
  pos?: StimulusPosition | null;
}

export interface PvtSummary {
  deviceKind: DeviceKind;
  /** Jumlah stimulus yang benar-benar tampil (valid + lapse + timeout + false start pasca-stimulus). */
  stimulusCount: number;
  validCount: number;
  /** lapse + timeout */
  lapses: number;
  falseStarts: number;
  /** Median waktu reaksi atas respons terhadap stimulus (tanpa false start; timeout = timeoutMs). null bila tidak ada. */
  medianRtMs: number | null;
  /** Rata-rata kecepatan respons (1/RT, per detik). Ukuran PVT yang umum dipakai. null bila tidak ada. */
  meanResponseSpeed: number | null;
  /** 1 − (lapses + falseStarts) / stimulusCount, dibatasi 0..1. [cek definisi di naskah] */
  performanceScore: number | null;
}

/** Jeda acak dalam [isiMinMs, isiMaxMs]. `rng` mengembalikan angka [0, 1). */
export function drawIsi(rng: () => number, cfg: PvtConfig = PVTB_DEFAULTS): number {
  const r = rng();
  if (!(r >= 0 && r < 1)) throw new Error("rng harus mengembalikan angka dalam [0, 1)");
  return Math.round(cfg.isiMinMs + r * (cfg.isiMaxMs - cfg.isiMinMs));
}

/** Klasifikasi respons yang datang SETELAH stimulus tampil. */
export function classifyRt(rtMs: number, cfg: PvtConfig = PVTB_DEFAULTS): TrialOutcome {
  if (!Number.isFinite(rtMs) || rtMs < 0) throw new Error(`Waktu reaksi tidak valid: ${rtMs}`);
  if (rtMs < cfg.falseStartThresholdMs) return "false_start";
  if (rtMs >= cfg.timeoutMs) return "timeout";
  if (rtMs >= cfg.lapseThresholdMs) return "lapse";
  return "valid";
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Menentukan jenis perangkat sesi dari daftar input. Campuran → yang paling sering. */
export function dominantDeviceKind(kinds: readonly DeviceKind[]): DeviceKind {
  if (kinds.length === 0) return "unknown";
  const counts = new Map<DeviceKind, number>();
  for (const k of kinds) counts.set(k, (counts.get(k) ?? 0) + 1);
  let best: DeviceKind = "unknown";
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}

export function summarizePvt(
  trials: readonly PvtTrial[],
  deviceKind: DeviceKind,
  cfg: PvtConfig = PVTB_DEFAULTS,
): PvtSummary {
  let validCount = 0;
  let lapses = 0;
  let falseStarts = 0;
  let stimulusCount = 0;
  const responseRts: number[] = [];

  for (const t of trials) {
    if (t.outcome === "false_start") {
      falseStarts++;
      if (t.rtMs !== null) stimulusCount++; // terlalu cepat setelah stimulus tampil
      continue;
    }
    stimulusCount++;
    if (t.outcome === "valid") validCount++;
    else lapses++; // lapse atau timeout
    const rt = t.outcome === "timeout" ? cfg.timeoutMs : t.rtMs;
    if (rt !== null) responseRts.push(rt);
  }

  const meanResponseSpeed =
    responseRts.length === 0
      ? null
      : responseRts.reduce((acc, rt) => acc + 1000 / rt, 0) / responseRts.length;

  const performanceScore =
    stimulusCount === 0 ? null : Math.max(0, Math.min(1, 1 - (lapses + falseStarts) / stimulusCount));

  return {
    deviceKind,
    stimulusCount,
    validCount,
    lapses,
    falseStarts,
    medianRtMs: median(responseRts),
    meanResponseSpeed,
    performanceScore,
  };
}

// ---------------------------------------------------------------------------
// Garis dasar pribadi (7 hari pertama) & perbandingan
// ---------------------------------------------------------------------------

export interface BaselineStat {
  mean: number;
  sd: number;
}

export interface PvtBaseline {
  deviceKind: DeviceKind;
  sessions: number;
  medianRtMs: BaselineStat;
  lapses: BaselineStat;
  meanResponseSpeed: BaselineStat;
}

/**
 * Minimal sesi untuk garis dasar = 2 (simpangan baku butuh ≥ 2 data). Sedikit sesi tidak membuat penilaian
 * gegabah karena ambangnya memakai interval prediksi-t yang melebar sendiri [prediksiT].
 * (Dokumen produk tetap meminta tes harian selama 7 hari pertama.)
 */
export const MIN_BASELINE_SESSIONS = 2;

function stat(values: readonly number[]): BaselineStat {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.length > 1 ? values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1) : 0;
  return { mean, sd: Math.sqrt(variance) };
}

/**
 * Membentuk garis dasar dari sesi-sesi sebelumnya untuk SATU jenis perangkat.
 * Mengembalikan null bila sesi yang cocok < MIN_BASELINE_SESSIONS.
 */
export function buildBaseline(
  history: readonly PvtSummary[],
  deviceKind: DeviceKind,
): PvtBaseline | null {
  const usable = history.filter(
    (s) => s.deviceKind === deviceKind && s.medianRtMs !== null && s.meanResponseSpeed !== null,
  );
  if (usable.length < MIN_BASELINE_SESSIONS) return null;
  return {
    deviceKind,
    sessions: usable.length,
    medianRtMs: stat(usable.map((s) => s.medianRtMs!)),
    lapses: stat(usable.map((s) => s.lapses)),
    meanResponseSpeed: stat(usable.map((s) => s.meanResponseSpeed!)),
  };
}

export type BaselineComparison =
  | { status: "no_baseline" }
  | {
      status: "normal" | "worse" | "much_worse";
      /** Skor-z; positif = lebih buruk dari biasanya. */
      z: { medianRtMs: number; lapses: number; meanResponseSpeed: number };
      reasons: string[];
    };

export interface CompareOptions {
  /**
   * Ambang dalam satuan simpangan baku. Bawaan: dihitung dari banyak sesi garis dasar dengan interval
   * prediksi-t — "worse" = t(0,95, n−1)·√(1+1/n), "much_worse" = t(0,975, n−1)·√(1+1/n) [prediksiT].
   * Untuk n besar mendekati 1,645 / 1,96 [normal90, normal95]. Bisa ditimpa (mis. untuk uji).
   */
  worseZ?: number;
  muchWorseZ?: number;
}

/** @deprecated ambang kini dihitung dari banyak sesi (lihat CompareOptions). */
export const COMPARE_DEFAULTS: Readonly<CompareOptions> = Object.freeze({});

/**
 * Resolusi waktu tampilan: satu frame pada layar 60 Hz = 1000/60 ms. Perbedaan waktu reaksi di bawah ini
 * tidak bisa dibedakan oleh layar, jadi dipakai sebagai simpangan baku minimum (bukan tebakan). [teknis]
 */
export const RT_RESOLUTION_MS = 1000 / 60;

function zWorse(value: number, s: BaselineStat, higherIsWorse: boolean, sdFloor: number): number {
  const sd = Math.max(s.sd, sdFloor, 1e-9);
  const z = (value - s.mean) / sd;
  return higherIsWorse ? z : -z;
}

/** Membandingkan satu sesi dengan garis dasar pribadi (jenis perangkat harus sama). */
export function compareToBaseline(
  summary: PvtSummary,
  baseline: PvtBaseline | null,
  options: Partial<CompareOptions> = {},
): BaselineComparison {
  if (
    baseline === null ||
    baseline.deviceKind !== summary.deviceKind ||
    summary.medianRtMs === null ||
    summary.meanResponseSpeed === null
  ) {
    return { status: "no_baseline" };
  }
  const pt = predictionThresholds(baseline.sessions);
  const opt = { worseZ: options.worseZ ?? pt.worse, muchWorseZ: options.muchWorseZ ?? pt.muchWorse };

  // Lapse adalah hitungan kejadian: sd minimum = 1 kejadian (resolusi terkecil pengukuran), supaya garis dasar
  // yang selalu 0 lapse tidak membuat 1 lapse langsung tak terhingga.
  const lapseStat: BaselineStat = { mean: baseline.lapses.mean, sd: Math.max(baseline.lapses.sd, 1) };

  const z = {
    medianRtMs: zWorse(summary.medianRtMs, baseline.medianRtMs, true, RT_RESOLUTION_MS),
    lapses: zWorse(summary.lapses, lapseStat, true, 0),
    // kecepatan = 1000/RT → resolusinya s²·ΔRT/1000
    meanResponseSpeed: zWorse(summary.meanResponseSpeed, baseline.meanResponseSpeed, false, (baseline.meanResponseSpeed.mean ** 2 * RT_RESOLUTION_MS) / 1000),
  };

  const reasons: string[] = [];
  if (z.medianRtMs >= opt.worseZ) reasons.push("Reaksi lebih lambat dari biasanya");
  if (z.lapses >= opt.worseZ) reasons.push("Lebih sering telat merespons dari biasanya");
  // Hindari alasan ganda: kecepatan rata-rata hanya disebut kalau median tidak sudah menangkapnya.
  if (z.meanResponseSpeed >= opt.worseZ && z.medianRtMs < opt.worseZ) {
    reasons.push("Kecepatan respons rata-rata turun");
  }

  const maxZ = Math.max(z.medianRtMs, z.lapses, z.meanResponseSpeed);
  const status = maxZ >= opt.muchWorseZ ? "much_worse" : maxZ >= opt.worseZ ? "worse" : "normal";
  return { status, z, reasons };
}
