import { describe, expect, it } from "vitest";
import { predictionThresholds, studentTQuantile, sustainedHighWindows, tukeyFarOutUpper } from "../../src/umum/stats";

describe("kuantil t Student (dibandingkan tabel t baku)", () => {
  const table: Array<[number, number, number]> = [
    // df, t 0,95, t 0,975
    [1, 6.314, 12.706],
    [2, 2.92, 4.303],
    [5, 2.015, 2.571],
    [10, 1.812, 2.228],
    [30, 1.697, 2.042],
  ];
  for (const [df, t95, t975] of table) {
    it(`df ${df}`, () => {
      expect(studentTQuantile(0.95, df)).toBeCloseTo(t95, 2);
      expect(studentTQuantile(0.975, df)).toBeCloseTo(t975, 2);
    });
  }
  it("df besar mendekati normal (1,645 / 1,960)", () => {
    expect(studentTQuantile(0.95, 10000)).toBeCloseTo(1.645, 2);
    expect(studentTQuantile(0.975, 10000)).toBeCloseTo(1.96, 2);
  });
});

describe("interval prediksi", () => {
  it("melebar saat sesi sedikit, menyempit saat banyak", () => {
    expect(() => predictionThresholds(1)).toThrow();
    const n2 = predictionThresholds(2);
    const n7 = predictionThresholds(7);
    expect(n2.muchWorse).toBeCloseTo(12.706 * Math.sqrt(1.5), 1);
    expect(n7.muchWorse).toBeLessThan(n2.muchWorse);
    expect(n7.muchWorse).toBeGreaterThan(1.96);
  });
});

describe("Tukey far out", () => {
  it("Q3 + 3·IQR; null bila < 4 data", () => {
    expect(tukeyFarOutUpper([1, 2, 3])).toBeNull();
    expect(tukeyFarOutUpper([1, 2, 3, 4, 5])).toBeCloseTo(4 + 3 * 2, 6); // Q1 2, Q3 4
  });
});

describe("sustainedHighWindows", () => {
  it("butuh ≥ 8 jendela sah; menandai hanya urutan ≥ minRun di atas batas", () => {
    expect(sustainedHighWindows([0, 0.1, 0, 0.1, 5, 5, 5], 3).fence).toBeNull();
    const v = [0, 0.02, -0.01, 0.01, 0.03, -0.02, 0.9, 0.95, 0.92, 0.01, 0, 0.02, 0.8];
    const r = sustainedHighWindows(v, 3);
    expect(r.flagged.slice(6, 9)).toEqual([true, true, true]);
    expect(r.flagged[12]).toBe(false); // satu jendela tinggi sendirian tidak dihitung
  });
});
