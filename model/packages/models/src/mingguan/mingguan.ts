/**
 * RINGKASAN PEKAN & WAWASAN TUBUH–PIKIRAN (tab Minggu, NARIK-WARAS-FINAL.md bag. 7.3).
 *
 * Ringkasan = hitungan, dibandingkan acuan bersumber:
 *  - batas harian 8 jam (atau batas pengemudi)        [uuLlaj90]
 *  - tidur ≥ 7 jam                                     [watson2015]
 *  - ≥ 1 hari libur per 6 hari narik (acuan)           [uuNaker79]
 *
 * Wawasan = pola PRIBADI yang hanya ditampilkan bila datanya benar-benar menunjukkan beda:
 *  - Uji eksak Fisher dua sisi [fisher], ambang α = 0,05 dibagi banyaknya wawasan yang diuji [bonferroni].
 *  - "Pikiran berat" = suasana hati Cek Waras ≥ 4 (agak/sangat tertekan; skala aplikasi, bag. 7.1).
 *  - Kalimatnya menyebut hitungan apa adanya dan tidak mengklaim sebab-akibat.
 * Tidak ada jumlah hari minimal karangan: uji Fisher sendiri tidak akan bermakna bila datanya terlalu sedikit.
 */
import type { DailyRecord } from "../pikiran/pikiran";
import type { SourceKey } from "../umum/sumber";

export const WEEKLY_RULES = Object.freeze({
  defaultDailyLimitHours: { value: 8, source: ["uuLlaj90"] as SourceKey[] },
  minSleepHours: { value: 7, source: ["watson2015"] as SourceKey[] },
  /** Narik sebanyak ini hari berturut-turut = melewati acuan 1 hari libur per 6 hari narik. */
  consecutiveDaysOver: { value: 7, source: ["uuNaker79"] as SourceKey[] },
  /** Suasana hati ≥ ini = "pikiran berat" (skala Cek Waras: 4 agak tertekan, 5 sangat tertekan). */
  heavyMood: { value: 4, source: ["produk"] as SourceKey[] },
  alpha: { value: 0.05, source: ["fisher", "bonferroni"] as SourceKey[] },
});

export interface WeeklySummary {
  days: number;
  workedHours: number;
  daysWorked: number;
  daysOff: number;
  daysOverLimit: number;
  avgSleepHours: number | null;
  daysSleepUnder7: number;
  maxConsecutiveWorkDays: number;
  /** Ada ≥ 1 hari libur dalam 7 hari (acuan 1 per 6 hari narik). */
  hasDayOff: boolean;
  heavyMoodDays: number;
  moodDays: number;
}

/** Ringkasan untuk 7 catatan terakhir (atau sebanyak yang ada). */
export function weeklySummary(records: readonly DailyRecord[], dailyLimitHours: number | null = null): WeeklySummary {
  const R = WEEKLY_RULES;
  const w = records.slice(-7);
  const limit = dailyLimitHours ?? R.defaultDailyLimitHours.value;
  const worked = w.filter((r) => (r.workHours ?? 0) > 0);
  const sleeps = w.map((r) => r.sleepHours).filter((x): x is number => x !== null);
  const moods = w.map((r) => r.mood).filter((x): x is NonNullable<typeof x> => x !== null);
  const daysOff = w.filter((r) => r.workHours === 0).length;
  return {
    days: w.length,
    workedHours: Math.round(worked.reduce((a, r) => a + (r.workHours ?? 0), 0) * 10) / 10,
    daysWorked: worked.length,
    daysOff,
    daysOverLimit: w.filter((r) => (r.workHours ?? 0) > limit).length,
    avgSleepHours: sleeps.length ? Math.round((sleeps.reduce((a, b) => a + b, 0) / sleeps.length) * 10) / 10 : null,
    daysSleepUnder7: sleeps.filter((s) => s < R.minSleepHours.value).length,
    maxConsecutiveWorkDays: Math.max(0, ...w.map((r) => r.consecutiveWorkDays)),
    hasDayOff: daysOff > 0,
    heavyMoodDays: moods.filter((m) => m >= R.heavyMood.value).length,
    moodDays: moods.length,
  };
}

// ---------------------------------------------------------------------------
// Uji eksak Fisher (2×2, dua sisi)
// ---------------------------------------------------------------------------

const logFact = (() => {
  const cache = [0];
  return (n: number) => {
    for (let i = cache.length; i <= n; i++) cache[i] = cache[i - 1]! + Math.log(i);
    return cache[n]!;
  };
})();

/**
 * p dua sisi untuk tabel [[a, b], [c, d]]: jumlah peluang semua tabel dengan total baris/kolom sama yang
 * peluangnya ≤ peluang tabel teramati (definisi baku uji eksak Fisher).
 */
export function fisherExact(a: number, b: number, c: number, d: number): number {
  const r1 = a + b, r2 = c + d, c1 = a + c, n = a + b + c + d;
  const logP = (x: number) =>
    logFact(r1) + logFact(r2) + logFact(c1) + logFact(n - c1) - logFact(n) - logFact(x) - logFact(r1 - x) - logFact(c1 - x) - logFact(r2 - c1 + x);
  const pObs = logP(a);
  let p = 0;
  for (let x = Math.max(0, c1 - r2); x <= Math.min(r1, c1); x++) {
    const lp = logP(x);
    if (lp <= pObs + 1e-7) p += Math.exp(lp);
  }
  return Math.min(1, p);
}

// ---------------------------------------------------------------------------
// Wawasan
// ---------------------------------------------------------------------------

export type InsightCode = "TIDUR_PENDEK" | "NARIK_LEWAT_BATAS" | "TANPA_LIBUR";

export interface Insight {
  code: InsightCode;
  /** Hari dengan kondisi: berapa yang pikirannya berat. */
  withCondition: { heavy: number; total: number };
  withoutCondition: { heavy: number; total: number };
  p: number;
  text: string;
  sources: SourceKey[];
}

interface Pair {
  cond: boolean;
  heavy: boolean;
}

/**
 * Wawasan pribadi dari riwayat (idealnya 28 hari). Kondisi & suasana hati yang dipasangkan:
 *  - TIDUR_PENDEK: tidur < 7 jam semalam → suasana hati pagi itu.
 *  - NARIK_LEWAT_BATAS: narik > batas harian → suasana hati keesokan paginya.
 *  - TANPA_LIBUR: hari ke-7+ berturut-turut narik → suasana hati pagi itu.
 */
export function bodyMindInsights(records: readonly DailyRecord[], dailyLimitHours: number | null = null): Insight[] {
  const R = WEEKLY_RULES;
  const limit = dailyLimitHours ?? R.defaultDailyLimitHours.value;
  const heavy = (r: DailyRecord | undefined) => (r && r.mood !== null ? r.mood >= R.heavyMood.value : null);

  const sets: Array<{ code: InsightCode; pairs: Pair[]; sources: SourceKey[]; label: string; other: string }> = [
    {
      code: "TIDUR_PENDEK",
      pairs: records.flatMap((r) => (r.sleepHours !== null && heavy(r) !== null ? [{ cond: r.sleepHours < R.minSleepHours.value, heavy: heavy(r)! }] : [])),
      sources: R.minSleepHours.source,
      label: "hari tidurmu kurang dari 7 jam",
      other: "hari lain",
    },
    {
      code: "NARIK_LEWAT_BATAS",
      pairs: records.slice(0, -1).flatMap((r, i) => {
        const h = heavy(records[i + 1]);
        return r.workHours !== null && h !== null ? [{ cond: r.workHours > limit, heavy: h }] : [];
      }),
      sources: R.defaultDailyLimitHours.source,
      label: `hari setelah kamu narik lebih dari ${limit} jam`,
      other: "hari lain",
    },
    {
      code: "TANPA_LIBUR",
      pairs: records.flatMap((r) => (heavy(r) !== null ? [{ cond: r.consecutiveWorkDays >= R.consecutiveDaysOver.value, heavy: heavy(r)! }] : [])),
      sources: R.consecutiveDaysOver.source,
      label: "hari ke-7 atau lebih tanpa libur",
      other: "hari lain",
    },
  ];

  const alpha = R.alpha.value / sets.length; // Bonferroni
  const out: Insight[] = [];
  for (const s of sets) {
    const a = s.pairs.filter((p) => p.cond && p.heavy).length;
    const b = s.pairs.filter((p) => p.cond && !p.heavy).length;
    const c = s.pairs.filter((p) => !p.cond && p.heavy).length;
    const d = s.pairs.filter((p) => !p.cond && !p.heavy).length;
    if (a + b === 0 || c + d === 0) continue;
    const p = fisherExact(a, b, c, d);
    const worse = a / (a + b) > c / (c + d);
    if (p < alpha && worse) {
      out.push({
        code: s.code,
        withCondition: { heavy: a, total: a + b },
        withoutCondition: { heavy: c, total: c + d },
        p,
        text: `Dari ${a + b} ${s.label}, ${a} hari pikiranmu berat. Di ${s.other}: ${c} dari ${c + d}.`,
        sources: [...s.sources, ...R.alpha.source],
      });
    }
  }
  return out;
}
