/**
 * Indikator Pikiran & Prediksi Pikiran — NARIK-WARAS-FINAL.md bag. 7.1 & 7.5.
 * Klaim: "memperkirakan risiko pikiran berat" — BUKAN mendeteksi/mendiagnosis stres.
 * Diperbarui 11 Des: setiap ambang menyebut kunci sumber di `sumber.ts`; tidak ada angka tebakan.
 *
 * Alur Prediksi Pikiran besok:
 *  1. Model regresi logistik PER PENGGUNA dilatih dari data pengemudi itu sendiri (label: suasana hati besok
 *     ≥ 4). Model HANYA dipakai bila terbukti lebih baik dari tebak acak pada data orang itu: AUC validasi
 *     silang leave-one-out dengan batas bawah 95% (galat baku Hanley–McNeil) > 0,5 [hanley1982].
 *     → tidak ada "minimal 14 hari" karangan: data sedikit = galat besar = model belum dipakai.
 *  2. Bila belum terbukti → ATURAN dengan faktor bersumber.
 *
 * Faktor (dipakai aturan & model):
 *  - suasana hati hari ini berat (≥ 4)        → perasaan punya momentum [bagnara2025]
 *  - narik hari ini > batas harian (8 jam)    → acuan [uuLlaj90]
 *  - narik ≥ 55 jam dalam 7 hari terakhir     → kerja panjang & gejala depresi, lebih kuat di Asia [virtanen2018]
 *  - tidur < 7 jam                            → [watson2015]; tidur ↔ suasana hati harian [konjarski2018]
 *  - ≥ 7 hari berturut-turut narik            → acuan 1 hari libur per 6 hari kerja [uuNaker79]
 *  - ≥ 2 pemicu sekaligus                     → definisi "beberapa pemicu" di bag. 7.1 [produk]
 */
import type { SourceKey } from "../umum/sumber";

export type Mood = 1 | 2 | 3 | 4 | 5;
export type RiskLevel = "rendah" | "sedang" | "tinggi";
export type PikiranIndicator = "hijau" | "kuning" | "merah";

/** Satu hari milik satu pengemudi (diturunkan dari checkins, shifts, breaks oleh mapper). */
export interface DailyRecord {
  /** Tanggal lokal YYYY-MM-DD. */
  date: string;
  /** Jam narik bersih; 0 = libur; null = tidak tercatat. */
  workHours: number | null;
  /** Lama tidur malam SEBELUM hari ini (jam); null = tidak tercatat. */
  sleepHours: number | null;
  /** Suasana hati pagi itu (Cek Waras); null = dilewati. */
  mood: Mood | null;
  /** Banyak pemicu stres yang diketuk pagi itu. */
  triggerCount: number;
  /** Hari berturut-turut narik sampai hari ini (termasuk hari ini bila narik). */
  consecutiveWorkDays: number;
}

// ---------------------------------------------------------------------------
// Ambang (semua bersumber)
// ---------------------------------------------------------------------------

export const RULES = Object.freeze({
  /** Suasana hati ≥ ini = agak/sangat tertekan (skala Cek Waras 1–5). */
  moodHeavy: { value: 4, source: ["produk"] as SourceKey[] },
  /** Narik > ini (jam) dalam sehari. */
  longDayHours: { value: 8, source: ["uuLlaj90"] as SourceKey[] },
  /** Narik ≥ ini (jam) dalam 7 hari terakhir. */
  longWeekHours: { value: 55, source: ["virtanen2018"] as SourceKey[] },
  /** Tidur < ini (jam). */
  shortSleepHours: { value: 7, source: ["watson2015", "konjarski2018"] as SourceKey[] },
  /** Narik berturut-turut ≥ ini (hari). */
  noDayOffDays: { value: 7, source: ["uuNaker79"] as SourceKey[] },
  /** "Beberapa pemicu sekaligus" = lebih dari satu. */
  manyTriggers: { value: 2, source: ["produk"] as SourceKey[] },
});

/** @deprecated pakai RULES.manyTriggers.value — dipertahankan untuk kompatibilitas. */
export const MANY_TRIGGERS = RULES.manyTriggers.value;

// ---------------------------------------------------------------------------
// Indikator Pikiran hari ini (bag. 7.1)
// ---------------------------------------------------------------------------

/**
 * Merah: suasana hati 5, atau 4 + Prediksi Pikiran tinggi.
 * Kuning: suasana hati 4, atau beberapa pemicu sekaligus, atau Prediksi Pikiran tinggi.
 * Hijau: selain itu. Suasana hati dilewati → hanya pemicu & prediksi yang dinilai.
 * (Aturan warna = keputusan produk di atas skala suasana hati aplikasi.) [produk]
 */
export function pikiranIndicator(mood: Mood | null, triggerCount: number, prediksiTinggi: boolean): PikiranIndicator {
  if (mood === 5 || (mood === 4 && prediksiTinggi)) return "merah";
  if (mood === 4 || triggerCount >= RULES.manyTriggers.value || prediksiTinggi) return "kuning";
  return "hijau";
}

// ---------------------------------------------------------------------------
// Faktor & fitur
// ---------------------------------------------------------------------------

export type FactorCode =
  | "SUASANA_HATI_BERAT"
  | "JAM_KERJA_PANJANG"
  | "JAM_KERJA_PANJANG_BERHARI"
  | "TIDUR_PENDEK"
  | "TANPA_LIBUR"
  | "BANYAK_PEMICU";

export const FACTOR_TEXT: Record<FactorCode, string> = {
  SUASANA_HATI_BERAT: "pikiranmu hari ini sudah berat",
  JAM_KERJA_PANJANG: "hari ini kamu narik lebih dari 8 jam",
  JAM_KERJA_PANJANG_BERHARI: "seminggu ini kamu narik 55 jam atau lebih",
  TIDUR_PENDEK: "tidurmu kurang dari 7 jam",
  TANPA_LIBUR: "kamu sudah 7 hari atau lebih tanpa libur",
  BANYAK_PEMICU: "banyak hal yang bikin kepikiran",
};

export const FACTOR_SOURCES: Record<FactorCode, SourceKey[]> = {
  SUASANA_HATI_BERAT: ["bagnara2025", ...RULES.moodHeavy.source],
  JAM_KERJA_PANJANG: RULES.longDayHours.source,
  JAM_KERJA_PANJANG_BERHARI: RULES.longWeekHours.source,
  TIDUR_PENDEK: RULES.shortSleepHours.source,
  TANPA_LIBUR: RULES.noDayOffDays.source,
  BANYAK_PEMICU: RULES.manyTriggers.source,
};

const FEATURES: readonly FactorCode[] = [
  "SUASANA_HATI_BERAT",
  "JAM_KERJA_PANJANG",
  "JAM_KERJA_PANJANG_BERHARI",
  "TIDUR_PENDEK",
  "TANPA_LIBUR",
  "BANYAK_PEMICU",
] as const;

/** Jam narik 7 hari terakhir sampai hari ke-i (nilai hilang diisi `fill`). */
function weekHours(records: readonly DailyRecord[], i: number, fill: number): number {
  return records.slice(Math.max(0, i - 6), i + 1).reduce((a, x) => a + (x.workHours ?? fill), 0);
}

/**
 * Vektor fitur hari ke-i (untuk memprediksi hari ke-i+1), berupa nilai kontinu (model tidak memakai ambang).
 * Nilai hilang → median pribadi supaya satu hari bolong tidak membuang data.
 */
export function featureVector(records: readonly DailyRecord[], i: number): number[] {
  const r = records[i]!;
  const med = (vals: Array<number | null>) => {
    const v = vals.filter((x): x is number => x !== null).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)]! : 0;
  };
  const work = r.workHours ?? med(records.map((x) => x.workHours));
  const sleep = r.sleepHours ?? med(records.map((x) => x.sleepHours));
  const mood = r.mood ?? med(records.map((x) => x.mood));
  return [mood, work, weekHours(records, i, work), -sleep, r.consecutiveWorkDays, r.triggerCount];
}

// ---------------------------------------------------------------------------
// Aturan (sebelum model terbukti)
// ---------------------------------------------------------------------------

export interface PikiranPrediction {
  level: RiskLevel;
  /** Peluang pikiran berat besok (hanya metode "model"). */
  probability: number | null;
  method: "aturan" | "model";
  /** Faktor penyumbang, urut dari terbesar. */
  factors: FactorCode[];
  /** Bukti kinerja model pada data pengguna (untuk layar "kenapa?" & laporan). */
  evidence?: { auc: number | null; aucLower: number | null; n: number; baseRate: number };
  sources: SourceKey[];
}

/** Faktor bersumber yang ada pada hari terakhir. */
export function presentFactors(records: readonly DailyRecord[]): FactorCode[] {
  const i = records.length - 1;
  if (i < 0) return [];
  const r = records[i]!;
  const R = RULES;
  const out: FactorCode[] = [];
  if (r.mood !== null && r.mood >= R.moodHeavy.value) out.push("SUASANA_HATI_BERAT");
  if (r.workHours !== null && r.workHours > R.longDayHours.value) out.push("JAM_KERJA_PANJANG");
  const known = records.slice(Math.max(0, i - 6), i + 1).filter((x) => x.workHours !== null);
  if (known.reduce((a, x) => a + x.workHours!, 0) >= R.longWeekHours.value) out.push("JAM_KERJA_PANJANG_BERHARI");
  if (r.sleepHours !== null && r.sleepHours < R.shortSleepHours.value) out.push("TIDUR_PENDEK");
  if (r.consecutiveWorkDays >= R.noDayOffDays.value) out.push("TANPA_LIBUR");
  if (r.triggerCount >= R.manyTriggers.value) out.push("BANYAK_PEMICU");
  return out;
}

/**
 * Tingkat dari faktor (KEPUTUSAN PRODUK — tidak ada studi yang memberi bobot gabungan faktor ini):
 *  - tinggi : pikiran hari ini sudah berat DAN ada ≥ 1 faktor lain (beban berlanjut + pemberat)
 *  - sedang : ada ≥ 1 faktor
 *  - rendah : tidak ada faktor
 */
export function predictByRules(records: readonly DailyRecord[]): PikiranPrediction {
  const f = presentFactors(records);
  const heavyToday = f.includes("SUASANA_HATI_BERAT");
  const level: RiskLevel = heavyToday && f.length >= 2 ? "tinggi" : f.length >= 1 ? "sedang" : "rendah";
  const sources = [...new Set<SourceKey>([...f.flatMap((x) => FACTOR_SOURCES[x]), "produk"])];
  return { level, probability: null, method: "aturan", factors: f, sources };
}

// ---------------------------------------------------------------------------
// Regresi logistik per pengguna
// ---------------------------------------------------------------------------

export interface LogisticModel {
  weights: number[];
  bias: number;
  mean: number[];
  sd: number[];
  trainedOn: number;
  positives: number;
}

/** Parameter TEKNIS pelatihan (bukan ambang penilaian; kinerja diukur lewat validasi silang). */
export interface TrainOptions {
  l2: number;
  learningRate: number;
  iterations: number;
}
export const TRAIN_DEFAULTS: Readonly<TrainOptions> = Object.freeze({ l2: 0.5, learningRate: 0.1, iterations: 800 });

/** Pasangan (fitur hari i, label hari i+1) yang lengkap. */
export function trainingPairs(records: readonly DailyRecord[]): { x: number[][]; y: number[] } {
  const x: number[][] = [];
  const y: number[] = [];
  for (let i = 0; i < records.length - 1; i++) {
    const next = records[i + 1]!.mood;
    if (next === null) continue;
    x.push(featureVector(records, i));
    y.push(next >= RULES.moodHeavy.value ? 1 : 0);
  }
  return { x, y };
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

export function trainLogistic(x: readonly number[][], y: readonly number[], options: Partial<TrainOptions> = {}): LogisticModel {
  const o = { ...TRAIN_DEFAULTS, ...options };
  const n = x.length;
  const k = x[0]?.length ?? FEATURES.length;
  const mean = Array.from({ length: k }, (_, j) => x.reduce((a, r) => a + r[j]!, 0) / Math.max(1, n));
  const sd = Array.from({ length: k }, (_, j) => Math.sqrt(x.reduce((a, r) => a + (r[j]! - mean[j]!) ** 2, 0) / Math.max(1, n)) || 1);
  const z = x.map((r) => r.map((v, j) => (v - mean[j]!) / sd[j]!));
  let w = new Array<number>(k).fill(0);
  let b = 0;
  for (let it = 0; it < o.iterations; it++) {
    const gw = new Array<number>(k).fill(0);
    let gb = 0;
    for (let i = 0; i < n; i++) {
      const err = sigmoid(b + z[i]!.reduce((a, v, j) => a + v * w[j]!, 0)) - y[i]!;
      for (let j = 0; j < k; j++) gw[j]! += err * z[i]![j]!;
      gb += err;
    }
    w = w.map((wj, j) => wj - o.learningRate * (gw[j]! / n + (o.l2 * wj) / n));
    b -= o.learningRate * (gb / n);
  }
  return { weights: w, bias: b, mean, sd, trainedOn: n, positives: y.filter((v) => v === 1).length };
}

/** Peluang & kontribusi tiap fitur (dalam satuan z × bobot). */
export function modelOutput(model: LogisticModel, features: readonly number[]): { probability: number; contributions: number[] } {
  const contributions = features.map((v, j) => ((v - model.mean[j]!) / model.sd[j]!) * model.weights[j]!);
  return { probability: sigmoid(model.bias + contributions.reduce((a, b) => a + b, 0)), contributions };
}

/**
 * Tingkat dari peluang, TANPA ambang karangan:
 *  - tinggi : peluang ≥ 0,5 (lebih mungkin berat daripada tidak) [logistik]
 *  - sedang : peluang di atas rata-rata pribadi (lebih mungkin dari biasanya) [logistik]
 *  - rendah : selain itu
 * Faktor = fitur yang mendorong ke "berat" (kontribusi > 0); ditampilkan 2 teratas supaya singkat [produk].
 */
export function predictWithModel(model: LogisticModel, features: readonly number[], baseRate: number): PikiranPrediction {
  const { probability: p, contributions } = modelOutput(model, features);
  const level: RiskLevel = p >= 0.5 ? "tinggi" : p > baseRate ? "sedang" : "rendah";
  const factors = contributions
    .map((c, j) => [FEATURES[j]!, c] as const)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([f]) => f);
  return { level, probability: p, method: "model", factors, sources: ["logistik", "hanley1982", ...factors.flatMap((f) => FACTOR_SOURCES[f])] };
}

// ---------------------------------------------------------------------------
// Evaluasi: AUC, galat baku Hanley–McNeil, validasi silang leave-one-out
// ---------------------------------------------------------------------------

/** AUC: peluang hari "berat" diberi skor lebih tinggi daripada hari "ringan" (0,5 = tebak acak) [hanley1982]. */
export function auc(scores: readonly number[], labels: readonly number[]): number | null {
  const pos = scores.filter((_, i) => labels[i] === 1);
  const neg = scores.filter((_, i) => labels[i] === 0);
  if (!pos.length || !neg.length) return null;
  let wins = 0;
  for (const p of pos) for (const q of neg) wins += p > q ? 1 : p === q ? 0.5 : 0;
  return wins / (pos.length * neg.length);
}

/** Galat baku AUC (Hanley & McNeil 1982, rumus tertutup). */
export function aucStandardError(a: number, nPos: number, nNeg: number): number {
  const q1 = a / (2 - a);
  const q2 = (2 * a * a) / (1 + a);
  return Math.sqrt((a * (1 - a) + (nPos - 1) * (q1 - a * a) + (nNeg - 1) * (q2 - a * a)) / (nPos * nNeg));
}

export interface LooResult {
  auc: number | null;
  /** Batas bawah 95% (AUC − 1,96 × galat baku). */
  aucLower: number | null;
  accuracy: number;
  n: number;
  positives: number;
}

/** Tiap hari diprediksi oleh model yang dilatih TANPA hari itu (tidak mengintip data uji). */
export function leaveOneOut(records: readonly DailyRecord[]): LooResult {
  const { x, y } = trainingPairs(records);
  const positives = y.filter((v) => v === 1).length;
  if (positives === 0 || positives === y.length) return { auc: null, aucLower: null, accuracy: 0, n: y.length, positives };
  const scores: number[] = [];
  let correct = 0;
  for (let i = 0; i < x.length; i++) {
    const m = trainLogistic(x.filter((_, j) => j !== i), y.filter((_, j) => j !== i));
    const p = modelOutput(m, x[i]!).probability;
    scores.push(p);
    if ((p >= 0.5 ? 1 : 0) === y[i]) correct++;
  }
  const a = auc(scores, y)!;
  const lower = a - 1.96 * aucStandardError(a, positives, y.length - positives);
  return { auc: a, aucLower: lower, accuracy: correct / x.length, n: x.length, positives };
}

/**
 * Pintu utama: prediksi pikiran BESOK dari riwayat sampai hari ini.
 * Model dipakai hanya bila batas bawah 95% AUC validasi silang > 0,5 [hanley1982, normal95]; selain itu aturan.
 */
export function predictPikiranTomorrow(records: readonly DailyRecord[]): PikiranPrediction {
  const rules = predictByRules(records);
  if (records.length < 2) return rules;
  const loo = leaveOneOut(records);
  if (loo.aucLower === null || loo.aucLower <= 0.5) {
    return { ...rules, evidence: { auc: loo.auc, aucLower: loo.aucLower, n: loo.n, baseRate: loo.n ? loo.positives / loo.n : 0 } };
  }
  const { x, y } = trainingPairs(records);
  const baseRate = loo.positives / loo.n;
  const pred = predictWithModel(trainLogistic(x, y), featureVector(records, records.length - 1), baseRate);
  return { ...pred, evidence: { auc: loo.auc, aucLower: loo.aucLower, n: loo.n, baseRate } };
}

/** Kalimat penjelasan siap tampil (template; Kawan Waras boleh menjelaskan lebih panjang). */
export function explainPrediction(pred: PikiranPrediction): string {
  if (pred.level === "rendah") return "Pikiranmu besok diperkirakan cukup ringan.";
  const why = pred.factors.map((f) => FACTOR_TEXT[f]);
  const reason = why.length ? (why.length === 1 ? why[0]! : `${why.slice(0, -1).join(", ")} dan ${why[why.length - 1]}`) : "";
  const lead = pred.level === "tinggi" ? "Besok pikiranmu kemungkinan berat" : "Besok pikiranmu mungkin agak berat";
  const base = pred.method === "model" ? " (dari pola pribadimu)" : "";
  return `${lead}${base}${reason ? `, karena ${reason}` : ""}. Jadwal besok dibuat lebih ringan.`;
}
