import { describe, expect, it } from "vitest";
import {
  FACTOR_SOURCES,
  RULES,
  SOURCES,
  auc,
  aucStandardError,
  explainPrediction,
  generateDemoHistory,
  leaveOneOut,
  pikiranIndicator,
  predictByRules,
  predictPikiranTomorrow,
  presentFactors,
  type DailyRecord,
} from "../../src";

const day = (over: Partial<DailyRecord> = {}): DailyRecord => ({
  date: "2026-12-10",
  workHours: 8,
  sleepHours: 7,
  mood: 2,
  triggerCount: 0,
  consecutiveWorkDays: 2,
  ...over,
});

describe("sumber", () => {
  it("setiap ambang & faktor merujuk sumber yang terdaftar", () => {
    for (const r of Object.values(RULES)) for (const k of r.source) expect(SOURCES[k]).toBeDefined();
    for (const ks of Object.values(FACTOR_SOURCES)) for (const k of ks) expect(SOURCES[k]).toBeDefined();
  });
});

describe("Indikator Pikiran hari ini (bag. 7.1)", () => {
  it("merah: suasana hati 5, atau 4 + prediksi tinggi", () => {
    expect(pikiranIndicator(5, 0, false)).toBe("merah");
    expect(pikiranIndicator(4, 0, true)).toBe("merah");
  });
  it("kuning: suasana hati 4, ≥2 pemicu, atau prediksi tinggi", () => {
    expect(pikiranIndicator(4, 0, false)).toBe("kuning");
    expect(pikiranIndicator(2, 2, false)).toBe("kuning");
    expect(pikiranIndicator(1, 0, true)).toBe("kuning");
  });
  it("hijau selain itu; suasana hati dilewati tidak dianggap berat", () => {
    expect(pikiranIndicator(3, 1, false)).toBe("hijau");
    expect(pikiranIndicator(null, 0, false)).toBe("hijau");
  });
});

describe("faktor bersumber", () => {
  it("ambang: >8 jam/hari (UU LLAJ), ≥55 jam/7 hari (Virtanen 2018), tidur <7 jam, ≥7 hari tanpa libur", () => {
    expect(presentFactors([day({ workHours: 8 })])).toEqual([]);
    expect(presentFactors([day({ workHours: 8.5 })])).toEqual(["JAM_KERJA_PANJANG"]);
    expect(presentFactors([day({ sleepHours: 6.5 })])).toEqual(["TIDUR_PENDEK"]);
    expect(presentFactors([day({ consecutiveWorkDays: 7 })])).toEqual(["TANPA_LIBUR"]);
    const week = Array.from({ length: 7 }, () => day({ workHours: 8 })); // 56 jam
    expect(presentFactors(week)).toContain("JAM_KERJA_PANJANG_BERHARI");
    const lighter = Array.from({ length: 7 }, () => day({ workHours: 7.5 })); // 52,5 jam
    expect(presentFactors(lighter)).not.toContain("JAM_KERJA_PANJANG_BERHARI");
  });
});

describe("Prediksi Pikiran — aturan (keputusan produk di atas faktor bersumber)", () => {
  it("tanpa faktor → rendah; satu faktor → sedang", () => {
    expect(predictByRules([day()]).level).toBe("rendah");
    expect(predictByRules([day({ sleepHours: 6 })]).level).toBe("sedang");
    expect(predictByRules([day({ mood: 4 })]).level).toBe("sedang");
  });
  it("pikiran hari ini berat + faktor lain → tinggi; sumber disertakan", () => {
    const p = predictByRules([day({ mood: 4, sleepHours: 5 })]);
    expect(p.level).toBe("tinggi");
    expect(p.factors).toEqual(["SUASANA_HATI_BERAT", "TIDUR_PENDEK"]);
    expect(p.sources).toEqual(expect.arrayContaining(["bagnara2025", "watson2015", "produk"]));
  });
  it("banyak faktor TANPA pikiran berat hari ini tetap sedang (tidak dilebih-lebihkan)", () => {
    expect(predictByRules([day({ workHours: 11, sleepHours: 5, consecutiveWorkDays: 8 })]).level).toBe("sedang");
  });
});

describe("Prediksi Pikiran — model hanya dipakai bila terbukti", () => {
  const demo = generateDemoHistory({ days: 30, endDate: new Date(2026, 11, 10) });

  it("galat baku Hanley–McNeil: nilai rujukan (AUC 0,5 & 0,9)", () => {
    // AUC 0,5, 10 positif/10 negatif: Q1 = Q2 = 1/3 → SE = sqrt((0,25 + 9·(1/3−1/4) + 9·(1/3−1/4))/100) = sqrt(0,0175) = 0,1323
    expect(aucStandardError(0.5, 10, 10)).toBeCloseTo(0.1323, 4);
    expect(aucStandardError(0.9, 10, 10)).toBeLessThan(aucStandardError(0.5, 10, 10));
  });

  it("data contoh 30 hari: batas bawah AUC > 0,5 → model dipakai, dengan bukti", () => {
    const p = predictPikiranTomorrow(demo);
    expect(p.method).toBe("model");
    expect(p.evidence!.aucLower!).toBeGreaterThan(0.5);
    expect(p.probability).toBeGreaterThanOrEqual(0);
    expect(p.probability).toBeLessThanOrEqual(1);
  });

  it("data sedikit (10 hari) → galat besar → tetap aturan (tanpa 'minimal 14 hari' karangan)", () => {
    const short = generateDemoHistory({ days: 10, endDate: new Date(2026, 11, 10) });
    const p = predictPikiranTomorrow(short);
    expect(p.method).toBe("aturan");
  });

  it("pola acak (suasana hati tak berhubungan dengan faktor) → model tidak lolos uji", () => {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const noise: DailyRecord[] = Array.from({ length: 30 }, (_, i) =>
      day({ date: `d${i}`, workHours: 6 + rnd() * 6, sleepHours: 5 + rnd() * 3, mood: (rnd() < 0.4 ? 4 : 2) as 2 | 4, consecutiveWorkDays: (i % 7) + 1 }),
    );
    expect(predictPikiranTomorrow(noise).method).toBe("aturan");
  });

  it("validasi silang pada data contoh: AUC > 0,7", () => {
    const r = leaveOneOut(demo);
    expect(r.n).toBeGreaterThanOrEqual(25);
    expect(r.auc!).toBeGreaterThan(0.7);
  });

  it("hari terakhir berat vs ringan (suasana hati sama, supaya data latih sama) → peluang besok lebih tinggi", () => {
    const last = demo.at(-1)!;
    const light = predictPikiranTomorrow([...demo.slice(0, -1), { ...last, workHours: 6, sleepHours: 8, triggerCount: 0 }]);
    const heavy = predictPikiranTomorrow([...demo.slice(0, -1), { ...last, workHours: 12, sleepHours: 5, triggerCount: 2 }]);
    expect(heavy.probability!).toBeGreaterThan(light.probability!);
    expect(heavy.factors.length).toBeGreaterThan(0);
  });
});

describe("auc & penjelasan", () => {
  it("auc: sempurna = 1, terbalik = 0, satu kelas = null", () => {
    expect(auc([0.9, 0.8, 0.2, 0.1], [1, 1, 0, 0])).toBe(1);
    expect(auc([0.1, 0.2, 0.8, 0.9], [1, 1, 0, 0])).toBe(0);
    expect(auc([0.5, 0.5], [1, 1])).toBeNull();
  });
  it("penjelasan: bahasa sehari-hari, tanpa istilah diagnosis", () => {
    const t = explainPrediction({ level: "tinggi", probability: 0.7, method: "model", factors: ["TIDUR_PENDEK", "JAM_KERJA_PANJANG"], sources: [] });
    expect(t).toMatch(/Besok pikiranmu kemungkinan berat/);
    expect(t).toMatch(/tidurmu kurang dari 7 jam dan hari ini kamu narik lebih dari 8 jam/);
    expect(t).not.toMatch(/stres|depresi|cemas|gangguan|diagnos/i);
  });
});
