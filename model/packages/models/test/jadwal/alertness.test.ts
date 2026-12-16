import { describe, expect, it } from "vitest";
import {
  CIRCADIAN_PHASE,
  SEVERE_KSS,
  TPM,
  alertnessFromKss,
  circadian,
  drowsyWindows,
  kssFromAlertness,
  morningKssOffset,
  calibrationFromCheckin,
  sAfterSleep,
  sAfterWake,
  simulateAlertness,
  type SleepEpisode,
} from "../../src/jadwal/alertness";

/** Tanggal lokal: hari ke-d (mulai 1 Des 2026), jam desimal h. */
const at = (d: number, h: number) => new Date(2026, 11, d, Math.floor(h), Math.round((h % 1) * 60));
/** Tidur tiap malam 23:00–07:00 (8 jam) selama `nights` malam mulai tanggal d0. */
const regularNights = (d0: number, nights: number, startH = 23, endH = 7): SleepEpisode[] =>
  Array.from({ length: nights }, (_, i) => ({ start: at(d0 + i, startH), end: at(d0 + i + 1, endH) }));

describe("parameter & konversi (sesuai sumber)", () => {
  it("laju pulih tidur [B] ≈ −0,3813 (= 0,381 di [A])", () => {
    expect(TPM.sleepRate).toBeCloseTo(-0.3813, 3); // paper menulis "≈ −0,3813"
  });

  it("KSS = 9,68 − 0,46 × kewaspadaan [B]", () => {
    expect(kssFromAlertness(14)).toBeCloseTo(3.24, 2); // sangat waspada
    expect(kssFromAlertness(7)).toBeCloseTo(6.46, 2); // ambang ngantuk [A]
    expect(alertnessFromKss(SEVERE_KSS)).toBeCloseTo(5.83, 2); // KSS 7 = ngantuk berat [B]
    expect(kssFromAlertness(-10)).toBe(9);
    expect(kssFromAlertness(40)).toBe(1);
  });

  it("proses C memuncak di fase kronotipe [B]", () => {
    expect(circadian(at(1, CIRCADIAN_PHASE.menengah))).toBeCloseTo(2.5, 1);
    expect(circadian(at(1, (CIRCADIAN_PHASE.menengah + 12) % 24))).toBeCloseTo(-2.5, 1);
  });
});

describe("proses S", () => {
  it("melek: turun mendekati asimtot bawah 2,4 [A]", () => {
    expect(sAfterWake(14, 0)).toBe(14);
    expect(sAfterWake(14, 16)).toBeLessThan(10);
    expect(sAfterWake(14, 200)).toBeCloseTo(2.4, 1);
  });

  it("tidur 8 jam dari 7,96 memulihkan S ke sekitar 13–14 (rem linear di bawah 12,2) [A][B]", () => {
    const s = sAfterSleep(7.96, 8);
    expect(s).toBeGreaterThan(13);
    expect(s).toBeLessThan(14.3);
  });

  it("tidur lebih singkat = pemulihan lebih sedikit", () => {
    expect(sAfterSleep(7.96, 4)).toBeLessThan(sAfterSleep(7.96, 8));
  });
});

describe("simulasi kewaspadaan", () => {
  it("skenario [A]: bangun 07:00 setelah tidur 8 jam, lalu melek 24 jam → titik terendah dini hari & di bawah ambang 7", () => {
    const sleeps = regularNights(1, 3); // 3 malam normal (1–4 Des)
    const pts = simulateAlertness(sleeps, at(4, 7), at(5, 7)); // melek 4 Des 07:00 → 5 Des 07:00 (tanpa tidur)
    const min = pts.reduce((a, b) => (b.alertness < a.alertness ? b : a));
    expect(min.t.getHours()).toBeGreaterThanOrEqual(3);
    expect(min.t.getHours()).toBeLessThanOrEqual(8);
    expect(min.alertness).toBeLessThan(TPM.sleepinessThreshold);
    expect(drowsyWindows(pts).length).toBeGreaterThan(0);
  });

  it("hari normal (tidur 23–07): jam kerja siang tidak masuk zona ngantuk berat", () => {
    const sleeps = regularNights(1, 4);
    const pts = simulateAlertness(sleeps, at(4, 8), at(4, 20));
    expect(drowsyWindows(pts)).toHaveLength(0);
  });

  it("tidur hanya 4 jam (03–07) → besoknya lebih ngantuk dibanding tidur 8 jam", () => {
    const normal = simulateAlertness(regularNights(1, 4), at(5, 9), at(5, 17));
    const short = simulateAlertness([...regularNights(1, 3), { start: at(5, 3), end: at(5, 7) }], at(5, 9), at(5, 17));
    const meanKss = (p: { kss: number }[]) => p.reduce((a, b) => a + b.kss, 0) / p.length;
    expect(meanKss(short)).toBeGreaterThan(meanKss(normal) + 0.3);
  });

  it("narik sampai larut (melek sejak 05:00) → malam masuk zona ngantuk berat", () => {
    const sleeps = regularNights(1, 3, 22, 5); // tidur 22–05
    const pts = simulateAlertness(sleeps, at(4, 5), at(5, 2));
    const w = drowsyWindows(pts);
    expect(w.length).toBeGreaterThan(0);
    expect(w[0]!.start.getHours() >= 21 || w[0]!.start.getHours() <= 2).toBe(true);
  });

  it("kalibrasi pagi: KSS laporan lebih tinggi → kurva bergeser ke lebih ngantuk (dibatasi skala KSS ≤ 9)", () => {
    const sleeps = regularNights(1, 4);
    const base = simulateAlertness(sleeps, at(5, 7), at(5, 18));
    const off = morningKssOffset(base, at(5, 7), base[0]!.kss + 2);
    expect(off).toBeCloseTo(2, 5);
    const cal = simulateAlertness(sleeps, at(5, 7), at(5, 18), { kssOffset: off });
    expect(cal[10]!.kss).toBeCloseTo(Math.min(9, base[10]!.kss + 2), 5);
    const fading = simulateAlertness(sleeps, at(5, 7), at(5, 18), { kssOffset: 2, kssOffsetAt: at(5, 7) });
    const fourHoursLater = fading.find((p) => p.t.getHours() === 11 && p.t.getMinutes() === 0)!;
    const base11 = base.find((p) => p.t.getHours() === 11 && p.t.getMinutes() === 0)!;
    expect(fourHoursLater.kss - base11.kss).toBeCloseTo(1, 1); // separuh setelah 4 jam
    const clamped = simulateAlertness(sleeps, at(5, 7), at(5, 18), { kssOffset: 10 });
    expect(clamped[10]!.kss).toBeCloseTo(9, 5); // tanpa batas +3 buatan; skala KSS berakhir di 9
  });
});

describe("calibrationFromCheckin (aturan keselamatan)", () => {
  const sleeps = [...regularNights(1, 3), { start: at(4, 2.5), end: at(4, 5.5) }]; // semalam cuma 3 jam
  it("lapor lebih ngantuk dari model → geseran positif", () => {
    expect(calibrationFromCheckin(sleeps, at(4, 5.75), 8).kssOffset).toBeGreaterThan(1);
  });
  it("lapor 'segar' setelah kurang tidur → TIDAK mengurangi kewaspadaan model (geseran 0)", () => {
    expect(calibrationFromCheckin(sleeps, at(4, 5.75), 2).kssOffset).toBe(0);
  });
  it("tanpa batas atas buatan (dulu +3), tetap ≥ 0; KSS hasil simulasi tetap ≤ 9", () => {
    const short2 = [...regularNights(1, 3), { start: at(4, 4.5), end: at(4, 5.5) }];
    const cal = calibrationFromCheckin(short2, at(4, 5.75), 9);
    expect(cal.kssOffset).toBeGreaterThan(3);
    const pts = simulateAlertness(short2, at(4, 6), at(4, 12), cal);
    expect(Math.max(...pts.map((p) => p.kss))).toBeLessThanOrEqual(9);
  });
});
