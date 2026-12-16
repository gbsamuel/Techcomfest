/**
 * Cek Mata — logika murni (tanpa kamera/DOM). Pengambilan landmark ada di
 * packages/hooks (MediaPipe Face Landmarker di web worker).
 *
 * Hanya ANGKA yang diproses; tidak ada gambar disimpan atau dikirim.
 * Masuk indikator Tenaga (tanda kantuk), BUKAN stres.
 *
 * PENTING (perbaikan 9 Des): skor kedip MediaPipe dan EAR berbeda per orang, per sudut
 * kamera, dan per pencahayaan. Ambang mutlak (mis. "skor ≥ 0,5 = kedip") gagal mendeteksi
 * kedipan banyak orang. Karena itu semua nilai mentah dinormalisasi dulu menjadi
 * "ketertutupan" 0..1 dengan KALIBRASI PRIBADI:
 *   ketertutupan = (nilai − nilaiMataTerbuka) / (nilaiMataTerpejam − nilaiMataTerbuka)
 * Kalibrasi manual (2 dtk mata terbuka + 2 dtk terpejam) paling akurat; tanpa itu dipakai
 * perkiraan otomatis dari sesi (kurang akurat, ditandai `method: "auto"`).
 *
 * Ukuran:
 * - PERCLOS: persentase waktu ketertutupan ≥ 0,8 (analog P80).
 * - Kedipan & kedipan panjang (deteksi dengan histeresis).
 * - Mata sayu: persentase waktu setengah terpejam (di antara terbuka & tertutup), di luar
 *   kedipan. Ini BUKAN ukuran baku PERCLOS — ukuran tambahan eksperimental. [teknis]
 * Sumber konsep: PERCLOS (review 2023; laporan US DOT), EAR (Soukupová & Čech 2016).
 * Parameter bertanda [teknis] = pengaturan detektor/penyaring sinyal, BUKAN ambang penilaian kesehatan; diuji
 * lewat unit test & uji tim (NARIK-WARAS-FINAL.md bag. 12). Ambang penilaian ada di sumber-ambang.md.
 */
import { predictionThresholds, sustainedHighWindows, tukeyFarOutUpper } from "../umum/stats";

// ---------------------------------------------------------------------------
// EAR dari landmark MediaPipe (468 titik)
// ---------------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

/** Indeks landmark MediaPipe Face Mesh untuk EAR: [p1, p2, p3, p4, p5, p6]. [cek] */
export const EAR_INDICES = {
  right: [33, 160, 158, 133, 153, 144] as const,
  left: [362, 385, 387, 263, 373, 380] as const,
};

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|). Titik harus dalam piksel (bukan ternormalisasi). */
export function eyeAspectRatio(p: readonly [Point, Point, Point, Point, Point, Point]): number | null {
  const [p1, p2, p3, p4, p5, p6] = p;
  const horizontal = dist(p1, p4);
  if (horizontal <= 0) return null;
  return (dist(p2, p6) + dist(p3, p5)) / (2 * horizontal);
}

/**
 * EAR rata-rata dua mata dari landmark ternormalisasi MediaPipe (0..1).
 * Dikalikan ukuran gambar supaya jarak x dan y sebanding.
 */
export function earFromLandmarks(
  landmarks: readonly Point[],
  imageWidth: number,
  imageHeight: number,
): number | null {
  const pick = (idx: readonly number[]) => {
    const pts = idx.map((i) => landmarks[i]);
    if (pts.some((q) => q === undefined)) return null;
    return pts.map((q) => ({ x: q!.x * imageWidth, y: q!.y * imageHeight })) as unknown as [
      Point, Point, Point, Point, Point, Point,
    ];
  };
  const r = pick(EAR_INDICES.right);
  const l = pick(EAR_INDICES.left);
  if (!r || !l) return null;
  const er = eyeAspectRatio(r);
  const el = eyeAspectRatio(l);
  if (er === null || el === null) return null;
  return (er + el) / 2;
}

// ---------------------------------------------------------------------------
// Sampel, utilitas
// ---------------------------------------------------------------------------

export interface EyeSample {
  /** Waktu (ms, monoton, mis. performance.now()). */
  tMs: number;
  /** EAR rata-rata; null bila wajah tidak terdeteksi. */
  ear: number | null;
  /** Skor kedip MediaPipe (blendshape eyeBlink kiri+kanan / 2), 0..1; null bila tidak ada. */
  blink: number | null;
  /** Kepala menoleh kiri/kanan (derajat, dari matriks transformasi wajah). Opsional. */
  yaw?: number | null;
  /** Kepala menunduk/mendongak (derajat). Opsional. */
  pitch?: number | null;
  /** Kecerahan rata-rata gambar 0..255 (tidak selalu diukur tiap frame). Opsional. */
  brightness?: number | null;
  /** Skor mulut terbuka MediaPipe (blendshape jawOpen), 0..1 — untuk deteksi menguap. Opsional. */
  jaw?: number | null;
}

// ---------------------------------------------------------------------------
// Posisi kepala, cahaya, panduan
// ---------------------------------------------------------------------------

export interface PoseLimits {
  /** |yaw| di atas ini → frame ditolak. [teknis] */
  maxYawDeg: number;
  /** |pitch| di atas ini → frame ditolak. [teknis] */
  maxPitchDeg: number;
  /** Kecerahan di bawah ini dianggap terlalu gelap. [teknis] */
  minBrightness: number;
}

export const POSE_DEFAULTS: Readonly<PoseLimits> = Object.freeze({
  maxYawDeg: 25,
  maxPitchDeg: 25,
  minBrightness: 50,
});

/** true bila posisi kepala cukup lurus (atau data pose tidak tersedia). */
export function poseOk(s: EyeSample, lim: PoseLimits = POSE_DEFAULTS): boolean {
  if (s.yaw != null && Math.abs(s.yaw) > lim.maxYawDeg) return false;
  if (s.pitch != null && Math.abs(s.pitch) > lim.maxPitchDeg) return false;
  return true;
}

export type EyeGuidance = "ok" | "no_face" | "face_straight" | "too_dark";

/** Petunjuk untuk pengguna dari satu sampel (dipakai B untuk teks panduan). */
export function eyeGuidance(s: EyeSample | null, lim: PoseLimits = POSE_DEFAULTS): EyeGuidance {
  if (!s || (s.ear === null && s.blink === null)) {
    return s?.brightness != null && s.brightness < lim.minBrightness ? "too_dark" : "no_face";
  }
  if (s.brightness != null && s.brightness < lim.minBrightness) return "too_dark";
  if (!poseOk(s, lim)) return "face_straight";
  return "ok";
}

export const GUIDANCE_TEXT: Record<EyeGuidance, string> = {
  ok: "Posisi pas",
  no_face: "Wajah belum terlihat. Arahkan kamera depan ke wajah",
  face_straight: "Hadapkan wajah lurus ke layar, pegang HP setinggi mata",
  too_dark: "Terlalu gelap. Cari tempat yang lebih terang",
};

/**
 * Sudut kepala dari matriks transformasi wajah MediaPipe (4×4, column-major).
 * Tanda +/- bisa berbeda antar-perangkat; yang dipakai hanya besarnya. [cek]
 */
export function poseFromMatrix(m: readonly number[]): { yaw: number; pitch: number } | null {
  if (m.length < 16) return null;
  const toDeg = 180 / Math.PI;
  const r20 = m[2]!;
  const yaw = Math.asin(Math.max(-1, Math.min(1, -r20))) * toDeg;
  const pitch = Math.atan2(m[6]!, m[10]!) * toDeg;
  return { yaw, pitch };
}

export type EyeSource = "blendshape" | "ear";

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx]!;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const valueOf = (s: EyeSample, source: EyeSource) => (source === "blendshape" ? s.blink : s.ear);

/** Pilih sumber: blendshape bila tersedia (lebih tahan posisi kepala), selain itu EAR. */
export function pickSource(samples: readonly EyeSample[], preferred: EyeSource = "blendshape"): EyeSource {
  return preferred === "blendshape" && samples.some((s) => s.blink !== null) ? "blendshape" : "ear";
}

// ---------------------------------------------------------------------------
// Kalibrasi pribadi
// ---------------------------------------------------------------------------

export interface EyeCalibration {
  source: EyeSource;
  /** Nilai mentah saat mata terbuka biasa. */
  open: number;
  /** Nilai mentah saat mata terpejam penuh. */
  closed: number;
  /** manual = dari langkah kalibrasi · auto = diperkirakan dari sesi (kurang akurat). */
  method: "manual" | "auto";
}

/**
 * Selisih minimal terbuka–terpejam agar kalibrasi dipercaya. [teknis]
 * blendshape: 0,15 (skala 0..1) · EAR: 20% dari EAR mata terbuka.
 */
export const MIN_CALIBRATION_SPAN = { blendshape: 0.15, earRelative: 0.2 };

function spanOk(source: EyeSource, open: number, closed: number): boolean {
  if (source === "blendshape") return closed - open >= MIN_CALIBRATION_SPAN.blendshape;
  return open > 0 && (open - closed) / open >= MIN_CALIBRATION_SPAN.earRelative;
}

/**
 * Kalibrasi manual dari dua jendela rekaman: mata terbuka biasa, lalu mata terpejam.
 * Mengembalikan null bila wajah tidak cukup terdeteksi atau mata ternyata tidak terpejam.
 */
export function calibrateEyes(
  openSamples: readonly EyeSample[],
  closedSamples: readonly EyeSample[],
  preferred: EyeSource = "blendshape",
  minSamplesPerWindow = 10, // [teknis] ±0,3 dtk di 30 fps
): EyeCalibration | null {
  const tryWith = (source: EyeSource): EyeCalibration | null => {
    const o = openSamples.map((s) => valueOf(s, source)).filter((v): v is number => v !== null);
    const c = closedSamples.map((s) => valueOf(s, source)).filter((v): v is number => v !== null);
    if (o.length < minSamplesPerWindow || c.length < minSamplesPerWindow) return null;
    const open = percentile(o, 50)!;
    const closed = percentile(c, 50)!;
    return spanOk(source, open, closed) ? { source, open, closed, method: "manual" } : null;
  };
  const first = pickSource([...openSamples, ...closedSamples], preferred);
  return tryWith(first) ?? (first === "blendshape" ? tryWith("ear") : null);
}

/**
 * Perkiraan otomatis dari satu sesi (tanpa langkah kalibrasi). Asumsi: mata terbuka hampir
 * sepanjang waktu, dan sesekali berkedip. [teknis]
 * - blendshape: terbuka = median; terpejam = max(persentil 98, terbuka + 0,25)
 * - EAR: terbuka = persentil 70; terpejam = min(persentil 2, terbuka × 0,55)
 */
export function autoCalibrate(samples: readonly EyeSample[], preferred: EyeSource = "blendshape"): EyeCalibration | null {
  const source = pickSource(samples, preferred);
  const v = samples.map((s) => valueOf(s, source)).filter((x): x is number => x !== null);
  if (v.length === 0) return null;
  if (source === "blendshape") {
    const open = percentile(v, 50)!;
    const closed = Math.min(1, Math.max(percentile(v, 98)!, open + 0.25));
    return { source, open, closed, method: "auto" };
  }
  const open = percentile(v, 70)!;
  if (open <= 0) return null;
  const closed = Math.min(percentile(v, 2)!, open * 0.55);
  return { source, open, closed, method: "auto" };
}

/** Ketertutupan 0 (terbuka) .. 1 (terpejam) dari satu sampel. null bila tidak ada data. */
export function closureOf(s: EyeSample, calib: EyeCalibration): number | null {
  const v = valueOf(s, calib.source);
  if (v === null) return null;
  const span = calib.closed - calib.open;
  if (span === 0) return null;
  return clamp01((v - calib.open) / span);
}

// ---------------------------------------------------------------------------
// Deteksi kedipan adaptif (tahan perubahan sudut kamera)
// ---------------------------------------------------------------------------
//
// Kedipan = perubahan CEPAT (±100–400 ms). Sudut kamera, posisi kepala, dan mata yang
// pelan-pelan menyayu berubah LAMBAT. Jadi kedipan dideteksi sebagai penyimpangan dari
// garis dasar bergulir (median 1,5 dtk terakhir di luar kedipan), bukan dari ambang tetap.
// Dua sinyal dipakai bersamaan (EAR turun ATAU skor kedip naik) supaya lebih peka.

export interface BlinkEvent {
  startMs: number;
  durationMs: number;
}

export interface BlinkDetectOptions {
  /** Panjang jendela garis dasar bergulir. [teknis] */
  baselineWindowMs: number;
  /** Mulai kedip bila EAR turun ≥ proporsi ini dari garis dasar … [teknis] */
  earDropOn: number;
  /** … selesai bila turunnya < proporsi ini. [teknis] */
  earDropOff: number;
  /** Mulai kedip bila skor kedip naik ≥ nilai ini di atas garis dasar … [teknis] */
  blinkRiseOn: number;
  /** … selesai bila naiknya < nilai ini. [teknis] */
  blinkRiseOff: number;
  /** Data hilang lebih lama dari ini memutus kedipan. [teknis] */
  maxGapMs: number;
  /** Minimal sampel di jendela sebelum garis dasar dipakai. [teknis] */
  minBaselineSamples: number;
  /**
   * "Kedipan" lebih lama dari ini bukan kedipan, tapi perubahan keadaan (mata menyayu/terpejam
   * lama) — ditangkap PERCLOS & mata sayu, lalu garis dasar dimulai ulang. [teknis]
   */
  maxBlinkMs: number;
}

export const BLINK_DEFAULTS: Readonly<BlinkDetectOptions> = Object.freeze({
  baselineWindowMs: 1500,
  earDropOn: 0.2,
  earDropOff: 0.1,
  blinkRiseOn: 0.15,
  blinkRiseOff: 0.07,
  maxGapMs: 300,
  minBaselineSamples: 5,
  maxBlinkMs: 2000,
});

export function detectBlinks(
  samplesIn: readonly EyeSample[],
  options: Partial<BlinkDetectOptions> = {},
  limits: PoseLimits = POSE_DEFAULTS,
): BlinkEvent[] {
  const o = { ...BLINK_DEFAULTS, ...options };
  const samples = [...samplesIn].sort((a, b) => a.tMs - b.tMs);
  const earWin: { t: number; v: number }[] = [];
  const blWin: { t: number; v: number }[] = [];
  const events: BlinkEvent[] = [];
  let inBlink = false;
  let start = 0;
  let lastValidT = -Infinity;

  const prune = (w: { t: number }[], now: number) => {
    while (w.length && now - w[0]!.t > o.baselineWindowMs) w.shift();
  };
  const base = (w: { v: number }[]) => (w.length >= o.minBaselineSamples ? percentile(w.map((x) => x.v), 50) : null);
  const close = (endT: number) => {
    if (inBlink && endT > start) events.push({ startMs: start, durationMs: endT - start });
    inBlink = false;
  };

  for (const s of samples) {
    const valid = (s.ear !== null || s.blink !== null) && poseOk(s, limits);
    if (!valid) {
      if (inBlink && s.tMs - lastValidT > o.maxGapMs) close(lastValidT);
      continue;
    }
    if (inBlink && s.tMs - lastValidT > o.maxGapMs) close(lastValidT);
    lastValidT = s.tMs;

    // Selama kedip, garis dasar DIBEKUKAN (tidak dipangkas, tidak ditambah).
    if (!inBlink) {
      prune(earWin, s.tMs);
      prune(blWin, s.tMs);
    }
    const earBase = base(earWin);
    const blBase = base(blWin);
    const drop = s.ear !== null && earBase !== null && earBase > 0 ? (earBase - s.ear) / earBase : null;
    const rise = s.blink !== null && blBase !== null ? s.blink - blBase : null;

    const on = (drop !== null && drop >= o.earDropOn) || (rise !== null && rise >= o.blinkRiseOn);
    // Selesai hanya bila ada pembanding dan semua sinyal yang ada sudah kembali normal.
    const off =
      (drop !== null || rise !== null) &&
      (drop === null || drop < o.earDropOff) &&
      (rise === null || rise < o.blinkRiseOff);

    if (!inBlink && on) {
      inBlink = true;
      start = s.tMs;
    } else if (inBlink && off) {
      close(s.tMs);
    } else if (inBlink && s.tMs - start > o.maxBlinkMs) {
      // Terlalu lama untuk kedipan → perubahan keadaan. Buang, mulai garis dasar baru.
      inBlink = false;
      earWin.length = 0;
      blWin.length = 0;
    }
    // Garis dasar hanya dari sampel di luar kedipan (supaya tidak "ikut terpejam").
    if (!inBlink) {
      if (s.ear !== null) earWin.push({ t: s.tMs, v: s.ear });
      if (s.blink !== null) blWin.push({ t: s.tMs, v: s.blink });
    }
  }
  close(lastValidT);
  return events;
}

// ---------------------------------------------------------------------------
// Menguap & kepala terangguk
// ---------------------------------------------------------------------------

export interface TimedEvent {
  startMs: number;
  durationMs: number;
}

export interface YawnOptions {
  /** Mulai menguap bila skor mulut terbuka ≥ ini … [teknis] */
  jawOn: number;
  /** … selesai bila turun < ini. [teknis] */
  jawOff: number;
  /** Mulut terbuka minimal selama ini baru dihitung menguap (bicara/tertawa lebih singkat). [teknis] */
  minMs: number;
}

export const YAWN_DEFAULTS: Readonly<YawnOptions> = Object.freeze({ jawOn: 0.5, jawOff: 0.35, minMs: 1500 });

/** Menguap = mulut terbuka lebar dan bertahan. Memakai skor jawOpen MediaPipe. */
export function detectYawns(samplesIn: readonly EyeSample[], options: Partial<YawnOptions> = {}): TimedEvent[] {
  const o = { ...YAWN_DEFAULTS, ...options };
  const samples = [...samplesIn].sort((a, b) => a.tMs - b.tMs);
  const out: TimedEvent[] = [];
  let start: number | null = null;
  let last = 0;
  for (const s of samples) {
    if (s.jaw == null) continue;
    if (start === null && s.jaw >= o.jawOn) start = s.tMs;
    else if (start !== null && s.jaw < o.jawOff) {
      if (s.tMs - start >= o.minMs) out.push({ startMs: start, durationMs: s.tMs - start });
      start = null;
    }
    last = s.tMs;
  }
  if (start !== null && last - start >= o.minMs) out.push({ startMs: start, durationMs: last - start });
  return out;
}

export interface NodOptions {
  /** Kepala berubah sudut (naik/turun) ≥ ini dari posisi biasanya … [teknis] */
  minDeg: number;
  /** … lalu kembali dalam waktu ini = terangguk. [teknis] */
  maxMs: number;
  /** Jendela posisi kepala "biasa" (median bergulir). [teknis] */
  baselineWindowMs: number;
}

export const NOD_DEFAULTS: Readonly<NodOptions> = Object.freeze({ minDeg: 12, maxMs: 2000, baselineWindowMs: 3000 });

/**
 * Kepala terangguk = sudut pitch menyimpang cepat dari posisi biasanya lalu kembali.
 * Tanda +/- pitch berbeda antar-perangkat, jadi yang dipakai besar simpangannya. [cek]
 */
export function detectNods(samplesIn: readonly EyeSample[], options: Partial<NodOptions> = {}): TimedEvent[] {
  const o = { ...NOD_DEFAULTS, ...options };
  const samples = [...samplesIn].filter((s) => s.pitch != null).sort((a, b) => a.tMs - b.tMs);
  const win: { t: number; v: number }[] = [];
  const out: TimedEvent[] = [];
  let start: number | null = null;
  for (const s of samples) {
    if (start === null) while (win.length && s.tMs - win[0]!.t > o.baselineWindowMs) win.shift();
    const base = win.length >= 5 ? percentile(win.map((w) => w.v), 50) : null;
    const dev = base === null ? 0 : Math.abs(s.pitch! - base);
    if (start === null && dev >= o.minDeg) start = s.tMs;
    else if (start !== null && dev < o.minDeg / 2) {
      if (s.tMs - start <= o.maxMs) out.push({ startMs: start, durationMs: s.tMs - start });
      start = null;
    } else if (start !== null && s.tMs - start > o.maxMs) {
      start = null; // posisi kepala berubah permanen, bukan terangguk
      win.length = 0;
    }
    if (start === null) win.push({ t: s.tMs, v: s.pitch! });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Metrik sesi
// ---------------------------------------------------------------------------

export interface EyeMetricsOptions {
  /** Sumber yang diutamakan untuk PERCLOS & mata sayu. Fallback otomatis ke EAR. */
  source: EyeSource;
  /** Ketertutupan (setelah kalibrasi pribadi) ≥ ini = mata ≥ 80% tertutup → PERCLOS P80 [perclosP80]. */
  closedThreshold: number;
  /**
   * Ketertutupan (dihaluskan) ≥ ini dihitung kelopak turun / mata sayu.
   * Disetel dari data asli 1 sesi user (9 Des, CSV berlabel): mata normal ≤ ±0,11 (persentil 90),
   * mata sayu ±0,21–0,24 → ambang 0,18 di tengahnya. Dulu 0,3 = mata sayu tidak pernah terhitung.
   * Baru n = 1 → wajib dicek ulang dengan uji tim. [disetel dari data, n=1]
   * 11 Des: HANYA untuk metrik informasi (droopyRatio, lowEyelidRatio); TIDAK dipakai menilai tingkat lelah.
   */
  droopyMin: number;
  /**
   * Kedipan ≥ durasi ini dihitung "kedipan panjang" — INFORMASI SAJA, tidak dipakai menilai: durasi kedip
   * sangat berbeda antar-orang [ingre2006, schleicher2008], jadi yang dinilai adalah rata-rata durasi kedip
   * dibanding garis dasar pribadi.
   */
  longBlinkMs: number;
  /** Jarak antar-sampel lebih dari ini dianggap data hilang. [teknis] */
  maxGapMs: number;
  /** Proporsi waktu data valid (wajah terlihat & posisi lurus) minimal agar hasil dipercaya. [teknis] */
  minValidRatio: number;
  /** Frame per detik minimal; di bawah ini kedipan singkat bisa terlewat. [teknis] */
  minFps: number;
  /** Minimal sampel valid. [teknis] */
  minValidSamples: number;
  blink: Partial<BlinkDetectOptions>;
  pose: PoseLimits;
}

export const EYE_DEFAULTS: Readonly<EyeMetricsOptions> = Object.freeze({
  source: "blendshape",
  closedThreshold: 0.8,
  droopyMin: 0.18,
  longBlinkMs: 500,
  maxGapMs: 500,
  minValidRatio: 0.7,
  minFps: 10,
  minValidSamples: 30,
  blink: {},
  pose: POSE_DEFAULTS,
});

export interface EyeMetrics {
  /**
   * Kualitas untuk KEADAAN LAMBAT (mata sayu, PERCLOS, terpejam lama):
   * ok = bisa dipakai · poor = wajah sering hilang/miring atau terlalu gelap · insufficient = data terlalu sedikit.
   * fps rendah TIDAK membuat poor — fps hanya memengaruhi penilaian kedipan (lihat blinkReliable).
   */
  quality: "ok" | "poor" | "insufficient";
  /** false bila fps < minFps: kedipan singkat bisa terlewat & durasi kedip tidak akurat → tidak dinilai. */
  blinkReliable: boolean;
  /** Penyebab kualitas turun, untuk pesan yang tepat ke pengguna. */
  qualityIssues: Array<"few_face" | "tilted" | "dark" | "low_fps">;
  source: EyeSource;
  /** Kalibrasi yang dipakai untuk PERCLOS & mata sayu (manual atau perkiraan otomatis). */
  calibration: EyeCalibration | null;
  durationMs: number;
  /** Proporsi waktu dengan wajah terlihat DAN posisi kepala lurus. */
  validRatio: number;
  /** Proporsi sampel wajah-terlihat yang ditolak karena kepala terlalu miring. */
  poseRejectedRatio: number;
  /** Proporsi pengukuran cahaya yang terlalu gelap. */
  lowLightRatio: number;
  /** Sampel per detik yang benar-benar dianalisis. */
  effectiveFps: number;
  /** 0..1; null bila insufficient. */
  perclos: number | null;
  blinkCount: number;
  blinksPerMinute: number | null;
  longBlinkCount: number;
  /**
   * Berapa kali mata terpejam (≥ 80% tertutup) JAUH lebih lama dari episode terpejam lain di sesi yang sama:
   * durasi > batas pencilan Tukey Q3 + 3·IQR [tukey1977]. Episode terpejam panjang menandai kantuk lebih berat
   * [alvaro2016]. Tanpa angka detik tetap; butuh ≥ 4 episode di sesi itu.
   */
  longClosureCount: number;
  /**
   * 0..1 waktu mata setengah terpejam (ketertutupan yang DIHALUSKAN di antara droopyMin dan
   * closedThreshold). Dihaluskan dengan median ±0,5 dtk: kedipan singkat hilang, kelopak yang
   * turun lama tetap terbaca walau bergetar. null bila insufficient. [eksperimental]
   */
  droopyRatio: number | null;
  /** 0..1 waktu kelopak TURUN (ketertutupan dihaluskan ≥ droopyMin, termasuk terpejam). Ukuran utama mata sayu. */
  lowEyelidRatio: number | null;
  meanClosure: number | null;
  /** Rata-rata durasi kedipan (ms); null bila tidak ada kedipan. Melambat saat lelah. */
  meanBlinkMs: number | null;
  /**
   * Lama (ms) mata MENYAYU di tengah tes: jendela 5 dtk yang ketertutupannya jauh di atas bagian paling terbuka
   * dari sesi yang sama, minimal 3 jendela berturut-turut (lihat `sustainedHighWindows`). Bisa dinilai sejak
   * hari pertama; null bila sesi terlalu pendek (< 8 jendela sah = ±40 dtk) atau tanpa kalibrasi.
   * Tidak menangkap mata yang sudah sayu sejak awal tes (itu tugas garis dasar).
   */
  menyayuMs?: number | null;
  /** Jumlah menguap (butuh skor mulut terbuka dari model). */
  yawnCount: number;
  /** Jumlah kepala terangguk (butuh data posisi kepala). */
  nodCount: number;
}

/** Jendela penghalusan ketertutupan untuk keadaan lambat (mata sayu). [teknis] */
export const SMOOTH_WINDOW_MS = 1000;

/**
 * Deteksi mata menyayu di dalam sesi.
 *  - Batas: batas dalam Tukey (pencilan baku, setara μ + 2,70σ) dari bagian paling terbuka sesi itu [tukey1977].
 *  - KEPUTUSAN DESAIN (tidak ada sumber untuk angkanya): jendela 5 dtk; minimal 3 jendela berturut-turut (15 dtk).
 * Dipilih dari simulasi sesi 3 menit (11 Des): peringatan palsu 1–6% sesi normal, episode sayu 20 dtk (+3,5σ)
 * terdeteksi 55–62% (lebih panjang → lebih sering). Pilihan lain: ≥ 2 jendela (palsu 6–14%, terdeteksi 74–77%)
 * atau batas far-out (palsu 0,4–1,5%, terdeteksi 23–30%). CSV berlabel user (9 Des): bagian sayu terdeteksi,
 * bagian normal tidak. Angka nyata wajib dicatat saat uji coba tim.
 */
export const MENYAYU = Object.freeze({ windowMs: 5000, minRun: 3 });

export function computeEyeMetrics(
  samplesIn: readonly EyeSample[],
  options: Partial<EyeMetricsOptions> = {},
  calibration: EyeCalibration | null = null,
): EyeMetrics {
  const opt = { ...EYE_DEFAULTS, ...options, pose: { ...POSE_DEFAULTS, ...options.pose } };
  const samples = [...samplesIn].sort((a, b) => a.tMs - b.tMs);

  // Sampel yang dipakai untuk keadaan lambat (PERCLOS, mata sayu): wajah terlihat & kepala lurus.
  const faceSamples = samples.filter((s) => s.ear !== null || s.blink !== null);
  const poseRejected = faceSamples.filter((s) => !poseOk(s, opt.pose)).length;
  const usable = (s: EyeSample) => (s.ear !== null || s.blink !== null) && poseOk(s, opt.pose);
  const usableSamples = samples.filter(usable);

  const light = samples.map((s) => s.brightness).filter((b): b is number => b != null);
  const lowLightRatio = light.length ? light.filter((b) => b < opt.pose.minBrightness).length / light.length : 0;

  const manualUsable =
    calibration !== null && usableSamples.some((s) => valueOf(s, calibration.source) !== null) ? calibration : null;
  const calib = manualUsable ?? autoCalibrate(usableSamples, opt.source);
  const source: EyeSource = calib?.source ?? pickSource(samples, opt.source);

  // Kedipan: detektor adaptif (kedua sinyal).
  const blinks = detectBlinks(samples, opt.blink, opt.pose);

  // Ketertutupan per sampel + versi DIHALUSKAN (median ±smoothWindowMs/2) untuk keadaan lambat.
  // Alasan (uji user 9 Des): saat menahan mata sayu, kelopak bergetar dan terbaca sebagai banyak
  // "kedipan"; dulu waktu selama kedipan dikeluarkan dari mata sayu → mata sayu tidak terdeteksi.
  const closures = samples.map((s) => (usable(s) && calib ? closureOf(s, calib) : null));
  const half = SMOOTH_WINDOW_MS / 2;
  const smoothed: Array<number | null> = new Array(samples.length).fill(null);
  {
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < samples.length; i++) {
      if (closures[i] === null) continue;
      const t = samples[i]!.tMs;
      while (samples[lo]!.tMs < t - half) lo++;
      while (hi + 1 < samples.length && samples[hi + 1]!.tMs <= t + half) hi++;
      const w: number[] = [];
      for (let j = lo; j <= hi; j++) if (closures[j] !== null) w.push(closures[j]!);
      smoothed[i] = percentile(w, 50);
    }
  }

  // Durasi tiap sampel = jarak ke sampel berikutnya (dibatasi maxGapMs).
  const intervals: number[] = [];
  for (let i = 0; i < samples.length - 1; i++) intervals.push(Math.max(0, samples[i + 1]!.tMs - samples[i]!.tMs));
  const typical = percentile(intervals, 50) ?? 0;
  const dtOf = (i: number) => {
    const raw = i < intervals.length ? intervals[i]! : typical;
    return raw > opt.maxGapMs ? 0 : raw;
  };
  const durationMs = samples.length > 1 ? samples[samples.length - 1]!.tMs - samples[0]!.tMs + typical : 0;

  let validTime = 0;
  let closedTime = 0;
  let droopyTime = 0;
  let lowLidTime = 0;
  let closureSum = 0;
  let validCount = 0;
  const maxBlinkMs = opt.blink.maxBlinkMs ?? BLINK_DEFAULTS.maxBlinkMs;
  void maxBlinkMs; // batas detektor kedipan (teknis), tidak lagi dipakai menilai terpejam lama
  const closedRuns: number[] = [];
  let closedRunStart: number | null = null;
  let closedRunLast = 0;
  const endClosedRun = () => {
    if (closedRunStart !== null) closedRuns.push(closedRunLast - closedRunStart);
    closedRunStart = null;
  };

  samples.forEach((s, i) => {
    if (!usable(s) || !calib) {
      endClosedRun();
      return;
    }
    const c = closures[i] ?? null;
    if (c === null) {
      endClosedRun();
      return;
    }
    const dt = dtOf(i);
    validCount++;
    validTime += dt;
    closureSum += c * dt;
    if (c >= opt.closedThreshold) {
      closedTime += dt;
      closedRunStart ??= s.tMs;
      closedRunLast = s.tMs + dt;
    } else {
      endClosedRun();
    }
    const sm = smoothed[i];
    if (sm != null && sm >= opt.droopyMin) {
      lowLidTime += dt;
      if (sm < opt.closedThreshold) droopyTime += dt;
    }
  });
  endClosedRun();
  const runFence = tukeyFarOutUpper(closedRuns, typical); // IQR minimum = jarak antar-frame (resolusi)

  // Mata menyayu di tengah tes: ketertutupan TANPA pemotongan di 0 (agar sebaran alami mata terbuka terlihat),
  // dihaluskan ±0,5 dtk, median per jendela 5 dtk.
  let menyayuMs: number | null = null;
  if (calib && samples.length > 1) {
    const span = calib.closed - calib.open;
    const raw = samples.map((x) => {
      const v = usable(x) ? valueOf(x, calib.source) : null;
      return v === null || span === 0 ? null : (v - calib.open) / span;
    });
    const t0 = samples[0]!.tMs;
    const nWin = Math.floor((samples[samples.length - 1]!.tMs - t0) / MENYAYU.windowMs);
    const expected = typical > 0 ? MENYAYU.windowMs / typical : 0;
    const medians: Array<number | null> = [];
    let lo = 0;
    let hi = 0;
    for (let w = 0; w < nWin; w++) {
      const a = t0 + w * MENYAYU.windowMs;
      const b = a + MENYAYU.windowMs;
      const vals: number[] = [];
      for (let i = 0; i < samples.length; i++) {
        const t = samples[i]!.tMs;
        if (t < a || t >= b || raw[i] === null) continue;
        while (samples[lo]!.tMs < t - half) lo++;
        while (hi + 1 < samples.length && samples[hi + 1]!.tMs <= t + half) hi++;
        const local: number[] = [];
        for (let j = lo; j <= hi; j++) if (raw[j] !== null) local.push(raw[j]!);
        const m = percentile(local, 50);
        if (m !== null) vals.push(m);
      }
      medians.push(vals.length >= opt.minValidRatio * expected ? percentile(vals, 50) : null);
    }
    const res = sustainedHighWindows(medians, MENYAYU.minRun);
    if (res.fence !== null) menyayuMs = res.flagged.filter(Boolean).length * MENYAYU.windowMs;
  }
  const longClosureCount = runFence === null ? 0 : closedRuns.filter((d) => d > runFence).length;

  const validRatio = durationMs > 0 ? clamp01(validTime / durationMs) : 0;
  const effectiveFps = durationMs > 0 ? samples.length / (durationMs / 1000) : 0;
  const insufficient = calib === null || validCount < opt.minValidSamples || validTime <= 0;
  const poseRejectedRatio = faceSamples.length ? poseRejected / faceSamples.length : 0;
  const faceRatio = samples.length ? faceSamples.length / samples.length : 0;
  const qualityIssues: EyeMetrics["qualityIssues"] = [];
  if (validRatio < opt.minValidRatio) qualityIssues.push(poseRejectedRatio > 0.3 && faceRatio >= opt.minValidRatio ? "tilted" : "few_face");
  if (lowLightRatio > 0.5) qualityIssues.push("dark");
  const blinkReliable = effectiveFps >= opt.minFps;
  if (!blinkReliable) qualityIssues.push("low_fps");
  const quality: EyeMetrics["quality"] = insufficient
    ? "insufficient"
    : validRatio < opt.minValidRatio || lowLightRatio > 0.5
      ? "poor"
      : "ok";

  return {
    quality,
    blinkReliable,
    qualityIssues,
    source,
    calibration: calib,
    durationMs,
    validRatio,
    poseRejectedRatio,
    lowLightRatio,
    effectiveFps,
    perclos: insufficient ? null : closedTime / validTime,
    blinkCount: blinks.length,
    blinksPerMinute: insufficient ? null : blinks.length / (validTime / 60_000),
    longBlinkCount: blinks.filter((b) => b.durationMs >= opt.longBlinkMs).length,
    longClosureCount,
    droopyRatio: insufficient ? null : droopyTime / validTime,
    lowEyelidRatio: insufficient ? null : lowLidTime / validTime,
    meanClosure: insufficient ? null : closureSum / validTime,
    meanBlinkMs: blinks.length ? blinks.reduce((a, b) => a + b.durationMs, 0) / blinks.length : null,
    menyayuMs: insufficient ? null : menyayuMs,
    yawnCount: detectYawns(samples).length,
    nodCount: detectNods(samples).length,
  };
}

/** Data mentah sesi sebagai CSV (untuk kalibrasi ambang dari uji tim). Tidak berisi gambar. */
export function samplesToCsv(samples: readonly EyeSample[]): string {
  const f = (v: number | null | undefined, d = 4) => (v == null ? "" : v.toFixed(d));
  const rows = samples.map((s) =>
    [f(s.tMs, 1), f(s.ear), f(s.blink), f(s.yaw, 1), f(s.pitch, 1), f(s.brightness, 0), f(s.jaw)].join(","),
  );
  return ["t_ms,ear,blink,yaw_deg,pitch_deg,brightness,jaw", ...rows].join("\n");
}



// ---------------------------------------------------------------------------
// Garis dasar pribadi Cek Mata & Skor Lelah Mata
// ---------------------------------------------------------------------------
//
// Mata sayu, kedipan lambat, dll. sangat berbeda antar-orang (bentuk mata, kamera, cahaya).
// Penilaian yang bisa dipercaya = dibandingkan dengan KONDISI BIASA orang itu sendiri.
// Sebelum garis dasar terbentuk, hanya tanda yang jelas dipakai (menguap, mata terpejam lama,
// kepala terangguk), dan hasilnya diberi label "belum yakin".

export interface MeanSd {
  mean: number;
  sd: number;
}

export interface EyeBaseline {
  sessions: number;
  perclos: MeanSd;
  longBlinksPerMinute: MeanSd;
  droopyRatio: MeanSd;
  lowEyelidRatio: MeanSd;
  meanClosure: MeanSd;
  meanBlinkMs: MeanSd;
  blinksPerMinute: MeanSd;
}

/** Minimal 2 sesi (simpangan baku butuh ≥ 2 data); ambang memakai interval prediksi-t [prediksiT]. */
export const MIN_EYE_BASELINE_SESSIONS = 2;
const meanSd = (v: number[]): MeanSd => {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = v.length > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / (v.length - 1)) : 0;
  return { mean, sd };
};
/** Hindari rata-rata dari array kosong (mean 0 = "tidak ada data", dilewati saat perbandingan). */
const nonEmpty = (v: number[]) => (v.length ? v : [0]);

const perMin = (count: number, m: EyeMetrics) => (m.durationMs > 0 ? count / (m.durationMs / 60_000) : 0);
/** Kedipan panjang + mata terpejam lama, per menit. */
const longPerMin = (m: EyeMetrics) => perMin(m.longBlinkCount + (m.longClosureCount ?? 0), m);

/** Hanya sesi berkualitas "ok" yang dipakai. */
export function buildEyeBaseline(history: readonly EyeMetrics[]): EyeBaseline | null {
  const ok = history.filter((m) => m.quality === "ok" && m.perclos !== null);
  if (ok.length < MIN_EYE_BASELINE_SESSIONS) return null;
  return {
    sessions: ok.length,
    perclos: meanSd(ok.map((m) => m.perclos!)),
    longBlinksPerMinute: meanSd(ok.map(longPerMin)),
    droopyRatio: meanSd(ok.map((m) => m.droopyRatio ?? 0)),
    lowEyelidRatio: meanSd(ok.map((m) => m.lowEyelidRatio ?? m.droopyRatio ?? 0)),
    meanClosure: meanSd(ok.map((m) => m.meanClosure ?? 0)),
    meanBlinkMs: meanSd(nonEmpty(ok.map((m) => m.meanBlinkMs).filter((v): v is number => v !== null))),
    blinksPerMinute: meanSd(ok.map((m) => m.blinksPerMinute ?? 0)),
  };
}

export type EyeComparison =
  | { status: "no_baseline" | "unreliable" }
  | {
      status: "normal" | "worse" | "much_worse";
      z: { perclos: number; openness: number; blinkDuration: number };
      reasons: string[];
    };

/**
 * Membandingkan sesi dengan garis dasar pribadi. Yang dinilai (semuanya ukuran kontinu, tanpa ambang tetap):
 *  - PERCLOS P80 [perclosP80]
 *  - rata-rata ketertutupan (mata sayu) — tanpa ambang "sayu"
 *  - rata-rata durasi kedip (melambat saat ngantuk; beda antar-orang besar) [ingre2006, schleicher2008]
 * Ambang: interval prediksi-t dari banyak sesi garis dasar [prediksiT]. Batas bawah sd (PERCLOS 0,02 ·
 * ketertutupan 0,05 · durasi kedip 30 ms) hanya pengaman numerik agar garis dasar yang identik tidak membagi
 * nol — parameter teknis, jarang aktif pada data nyata.
 */
export function compareEyeToBaseline(
  m: EyeMetrics,
  baseline: EyeBaseline | null,
  thresholds?: { worseZ: number; muchWorseZ: number },
): EyeComparison {
  if (m.quality !== "ok" || m.perclos === null) return { status: "unreliable" };
  if (!baseline || baseline.sessions < MIN_EYE_BASELINE_SESSIONS) return { status: "no_baseline" };
  const pt = predictionThresholds(baseline.sessions);
  const th = thresholds ?? { worseZ: pt.worse, muchWorseZ: pt.muchWorse };
  const z = (v: number, s: MeanSd, floor: number) => (v - s.mean) / Math.max(s.sd, floor);
  const zs = {
    perclos: z(m.perclos, baseline.perclos, 0.02),
    openness: z(m.meanClosure ?? 0, baseline.meanClosure, 0.05), // makin tertutup = makin buruk
    blinkDuration:
      m.blinkReliable !== false && m.meanBlinkMs !== null && baseline.meanBlinkMs.mean > 0
        ? z(m.meanBlinkMs, baseline.meanBlinkMs, 30)
        : 0,
  };
  const reasons: string[] = [];
  if (zs.openness >= th.worseZ) reasons.push("Mata lebih sayu dari biasanya");
  if (zs.blinkDuration >= th.worseZ) reasons.push("Kedipan lebih lambat dari biasanya");
  if (zs.perclos >= th.worseZ) reasons.push("Mata lebih sering terpejam dari biasanya");
  const maxZ = Math.max(...Object.values(zs));
  const status = maxZ >= th.muchWorseZ ? "much_worse" : maxZ >= th.worseZ ? "worse" : "normal";
  return { status, z: zs, reasons };
}

// ---------------------------------------------------------------------------
// Skor Lelah Mata — ATURAN KESELAMATAN (diperbarui 11 Des: tanpa bobot/ambang tebakan)
// ---------------------------------------------------------------------------
//
// 1. Cek Mata hanya boleh MENAIKKAN kewaspadaan. Hasil terbaik = "belum terlihat tanda lelah" + "bukan jaminan".
// 2. Tingkat:
//    - lelah     : ada episode terpejam jauh lebih lama dari biasanya di sesi itu [tukey1977, alvaro2016],
//                  atau "jauh lebih buruk" dari garis dasar pribadi [prediksiT]
//    - agak_lelah: "lebih buruk" dari garis dasar pribadi [prediksiT]
//    - tidak_ada_tanda: garis dasar ada & normal, tanpa tanda di atas
//    - tidak_terbaca : kualitas kurang, ATAU belum ada garis dasar dan tidak ada tanda jelas
//      (mata sayu tidak dinilai tanpa garis dasar — tidak ada ambang bersumber untuk menilai dari 1 sesi).
// 3. Menguap & kepala terangguk dicatat sebagai INFORMASI, tidak menentukan tingkat: belum ada sumber yang kami
//    baca untuk ambang deteksinya; Anderson 2023 menemukan "head dropping down" tidak memprediksi kejadian berat.

export type EyeFatigueLevel = "tidak_ada_tanda" | "agak_lelah" | "lelah" | "tidak_terbaca";

export interface EyeFatigue {
  level: EyeFatigueLevel;
  /** @deprecated selalu null sejak 11 Des (skor berbobot dihapus karena bobotnya tidak bersumber). */
  score: null;
  /** baseline = dibandingkan kondisi biasamu · tanda_jelas = hanya episode terpejam panjang yang bisa dinilai. */
  basis: "baseline" | "tanda_jelas";
  reasons: string[];
  /** Informasi tambahan yang tidak menentukan tingkat (menguap, terangguk). */
  info: string[];
  /** Catatan untuk ditampilkan apa adanya (keterbatasan / saran). */
  note: string | null;
}

export const FATIGUE_LABEL: Record<EyeFatigueLevel, string> = {
  tidak_ada_tanda: "Belum terlihat tanda lelah dari mata",
  agak_lelah: "Mata terlihat agak lelah",
  lelah: "Mata terlihat lelah",
  tidak_terbaca: "Kondisi mata belum bisa dinilai",
};

const NOT_A_GUARANTEE = "Ini bukan jaminan kamu segar. Kalau merasa ngantuk, tetap istirahat dulu.";
const NEED_BASELINE = `Mata sayu & kedipan lambat baru bisa dinilai setelah ${MIN_EYE_BASELINE_SESSIONS} kali Cek Mata berkualitas baik (dibandingkan kondisi biasamu).`;

/** Pesan penyebab kualitas turun, sesuai masalah sebenarnya. */
export function qualityNote(m: EyeMetrics): string | null {
  const parts: string[] = [];
  for (const q of m.qualityIssues ?? []) {
    if (q === "few_face") parts.push("Wajah sering tidak terlihat kamera.");
    if (q === "tilted") parts.push("Kepala sering terlalu miring/menunduk.");
    if (q === "dark") parts.push("Terlalu gelap.");
    if (q === "low_fps") parts.push(`Kamera/perangkat lambat (${m.effectiveFps.toFixed(1)} fps), jadi kedipan tidak ikut dinilai.`);
  }
  return parts.length ? parts.join(" ") : null;
}

const joinNotes = (...n: Array<string | null>) => n.filter(Boolean).join(" ") || null;

export function assessEyeFatigue(m: EyeMetrics, baseline: EyeBaseline | null): EyeFatigue {
  const info: string[] = [];
  if (m.yawnCount > 0) info.push(`Menguap ${m.yawnCount}×`);
  if (m.nodCount > 0) info.push(`Kepala terangguk ${m.nodCount}×`);
  if (m.quality === "insufficient") {
    return { level: "tidak_terbaca", score: null, basis: "tanda_jelas", reasons: [], info, note: "Wajah kurang terlihat. Cek posisi & cahaya." };
  }
  const clear: string[] = [];
  if (m.longClosureCount > 0) clear.push(`Mata terpejam jauh lebih lama dari biasanya ${m.longClosureCount}×`);
  // Mata menyayu di tengah tes (dibanding bagian paling terbuka sesi yang sama) → minimal agak lelah [produk].
  const drooped = (m.menyayuMs ?? 0) > 0 ? [`Mata menyayu ±${Math.round((m.menyayuMs ?? 0) / 1000)} dtk di tengah tes`] : [];

  const cmp = compareEyeToBaseline(m, baseline);
  if (cmp.status === "normal" || cmp.status === "worse" || cmp.status === "much_worse") {
    const level: EyeFatigueLevel =
      clear.length || cmp.status === "much_worse" ? "lelah" : cmp.status === "worse" || drooped.length ? "agak_lelah" : "tidak_ada_tanda";
    return {
      level,
      score: null,
      basis: "baseline",
      reasons: [...clear, ...drooped, ...cmp.reasons],
      info,
      note: joinNotes(
        level === "tidak_ada_tanda" ? NOT_A_GUARANTEE : null,
        level === "tidak_ada_tanda" && baseline ? `Garis dasar dari ${baseline.sessions} sesi; makin banyak sesi, makin peka.` : null,
        qualityNote(m),
      ),
    };
  }
  if (clear.length || drooped.length) {
    return {
      level: clear.length ? "lelah" : "agak_lelah",
      score: null,
      basis: "tanda_jelas",
      reasons: [...clear, ...drooped],
      info,
      note: joinNotes(NEED_BASELINE, qualityNote(m)),
    };
  }
  return { level: "tidak_terbaca", score: null, basis: "tanda_jelas", reasons: [], info, note: joinNotes(NEED_BASELINE, qualityNote(m)) };
}
