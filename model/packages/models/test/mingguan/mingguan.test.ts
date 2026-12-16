import { describe, expect, it } from "vitest";
import { WEEKLY_RULES, SOURCES, bodyMindInsights, fisherExact, generateDemoHistory, weeklySummary, type DailyRecord } from "../../src";

const rec = (o: Partial<DailyRecord>, i: number): DailyRecord => ({
  date: `2026-11-${String(i + 1).padStart(2, "0")}`,
  workHours: 8,
  sleepHours: 7.5,
  mood: 2,
  triggerCount: 0,
  consecutiveWorkDays: 1,
  ...o,
});

describe("uji eksak Fisher", () => {
  it("cocok dengan nilai rujukan (tea tasting Fisher: [[3,1],[1,3]] → p = 0,486)", () => {
    expect(fisherExact(3, 1, 1, 3)).toBeCloseTo(0.4857, 3);
  });
  it("tabel ekstrem [[10,0],[0,10]] → p sangat kecil; tabel seimbang → p = 1", () => {
    expect(fisherExact(10, 0, 0, 10)).toBeLessThan(0.0001);
    expect(fisherExact(5, 5, 5, 5)).toBeCloseTo(1, 5);
  });
});

describe("ringkasan pekan", () => {
  it("aturan bersumber", () => {
    for (const r of Object.values(WEEKLY_RULES)) for (const k of r.source) expect(SOURCES[k]).toBeDefined();
  });
  it("menghitung jam, libur, lewat batas, tidur < 7 jam", () => {
    const w = [8, 10, 9, 0, 8, 11, 7].map((h, i) => rec({ workHours: h, sleepHours: i % 2 ? 6 : 7.5, mood: i === 5 ? 4 : 2 }, i));
    const s = weeklySummary(w);
    expect(s).toMatchObject({ workedHours: 53, daysWorked: 6, daysOff: 1, daysOverLimit: 3, daysSleepUnder7: 3, hasDayOff: true, heavyMoodDays: 1 });
  });
});

describe("wawasan tubuh–pikiran", () => {
  it("pola kuat (tidur pendek → pikiran berat) muncul dengan hitungan apa adanya", () => {
    const r = Array.from({ length: 28 }, (_, i) => rec({ sleepHours: i % 2 ? 5.5 : 8, mood: i % 2 ? 4 : 2 }, i));
    const ins = bodyMindInsights(r);
    const t = ins.find((x) => x.code === "TIDUR_PENDEK")!;
    expect(t.withCondition).toEqual({ heavy: 14, total: 14 });
    expect(t.text).toBe("Dari 14 hari tidurmu kurang dari 7 jam, 14 hari pikiranmu berat. Di hari lain: 0 dari 14.");
    expect(t.p).toBeLessThan(0.05 / 3);
  });
  it("data sedikit / tanpa pola → tidak ada wawasan (tidak dikarang)", () => {
    const few = [rec({ sleepHours: 5, mood: 4 }, 0), rec({ sleepHours: 8, mood: 2 }, 1), rec({ sleepHours: 5, mood: 2 }, 2)];
    expect(bodyMindInsights(few)).toEqual([]);
    const flat = Array.from({ length: 28 }, (_, i) => rec({ sleepHours: i % 2 ? 5.5 : 8, mood: i % 4 < 2 ? 4 : 2 }, i));
    expect(bodyMindInsights(flat).find((x) => x.code === "TIDUR_PENDEK")).toBeUndefined();
  });
  it("berjalan pada data contoh 30 hari tanpa error", () => {
    const d = generateDemoHistory({ days: 30, endDate: new Date(2026, 11, 10) });
    expect(Array.isArray(bodyMindInsights(d))).toBe(true);
    expect(weeklySummary(d).days).toBe(7);
  });
});
