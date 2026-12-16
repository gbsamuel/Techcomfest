import { describe, expect, it } from "vitest";
import { buildPlan } from "@narik-waras/models";
import {
  dailyRecordsFrom,
  pikiranSummary,
  consecutiveWorkDays,
  estimateSleep,
  localDate,
  planToRow,
  sleepsFromCheckins,
  toPlanInput,
  usualWorkHours,
  workedHoursByDay,
  type Break,
  type Checkin,
  type DriverSettings,
  type Shift,
} from "../src";

const iso = (d: number, h: number) => new Date(2026, 11, d, Math.floor(h), Math.round((h % 1) * 60)).toISOString();
const settings: DriverSettings = {
  userId: "u1",
  apps: ["Gojek", "Grab"],
  dailyLimitHours: 8,
  usualStartHour: 6,
  quietHours: [13],
  updatedAt: iso(1, 0),
};
const shift = (id: string, d: number, from: number, to: number | null): Shift => ({
  id,
  userId: "u1",
  startedAt: iso(d, from),
  endedAt: to === null ? null : iso(d, to),
  endedAtSource: to === null ? null : "button",
});
const brk = (shiftId: string, d: number, from: number, to: number): Break => ({ id: `b-${shiftId}`, shiftId, startedAt: iso(d, from), endedAt: iso(d, to), source: "button" });
const checkin = (d: number, kss: number, sleep: [number, number] | null): Checkin => ({
  id: `c${d}`,
  userId: "u1",
  at: iso(d, 5.75),
  kss,
  mood: 3,
  sleepStart: sleep ? iso(sleep[0] >= 12 ? d - 1 : d, sleep[0]) : null, // 21.30 → malam sebelumnya; 02.30 → hari yang sama
  sleepEnd: sleep ? iso(d, sleep[1]) : null,
  sleepSource: sleep ? "confirmed" : null,
  yesterday: null,
  triggers: [],
});

describe("estimateSleep", () => {
  it("jam Selesai semalam → jam Cek Waras", () => {
    expect(estimateSleep(iso(9, 21.5), iso(10, 5.5))).toEqual({ start: iso(9, 21.5), end: iso(10, 5.5) });
  });
  it("tidak masuk akal (<2 jam / >16 jam / tidak ada shift) → null, tanyakan manual", () => {
    expect(estimateSleep(iso(10, 4.5), iso(10, 5.5))).toBeNull();
    expect(estimateSleep(iso(9, 8), iso(10, 5.5))).toBeNull();
    expect(estimateSleep(null, iso(10, 5.5))).toBeNull();
  });
});

describe("jam kerja", () => {
  const shifts = [shift("s7", 7, 6, 15), shift("s8", 8, 6, 14), shift("s9", 9, 6, 16), shift("s10", 10, 6, null)];
  const breaks = [brk("s7", 7, 10, 11), brk("s9", 9, 10, 10.5)];

  it("jam bersih = durasi − istirahat; shift berjalan diabaikan", () => {
    const m = workedHoursByDay(shifts, breaks);
    expect(m.get(localDate(iso(7, 6)))).toBe(8);
    expect(m.get(localDate(iso(9, 6)))).toBe(9.5);
    expect(m.has(localDate(iso(10, 6)))).toBe(false);
  });

  it("rata-rata jam biasanya (dibulatkan 0,5); <3 hari kerja → null", () => {
    expect(usualWorkHours(shifts, breaks, new Date(2026, 11, 10))).toBe(8.5); // (8 + 8 + 9,5) / 3
    expect(usualWorkHours(shifts.slice(0, 2), breaks, new Date(2026, 11, 10))).toBeNull();
  });

  it("hari berturut-turut narik dihitung mundur dari kemarin", () => {
    expect(consecutiveWorkDays(shifts, new Date(2026, 11, 10))).toBe(3);
    expect(consecutiveWorkDays([shift("x", 7, 6, 10), shift("y", 9, 6, 10)], new Date(2026, 11, 10))).toBe(1);
  });
});

describe("toPlanInput & planToRow", () => {
  const checkins = [checkin(7, 3, [21.5, 5.5]), checkin(8, 3, [21.5, 5.5]), checkin(9, 3, [21.5, 5.5]), checkin(10, 8, [2.5, 5.5])];
  const shifts = [shift("s7", 7, 6, 14), shift("s8", 8, 6, 14), shift("s9", 9, 6, 14)];

  it("data tersimpan → masukan jadwal lengkap", () => {
    const input = toPlanInput({ date: new Date(2026, 11, 11), settings, checkins, shifts, breaks: [] });
    expect(input.sleeps).toHaveLength(4);
    expect(input.usualWorkHours).toBe(8);
    expect(input.quietHours).toEqual([13]);
    expect(input.consecutiveWorkDays).toBe(0); // mundur dari 10 Des: tanggal 10 tidak ada shift
    const withToday = toPlanInput({ date: new Date(2026, 11, 11), settings, checkins, shifts: [...shifts, shift("s10", 10, 6, 14)], breaks: [] });
    expect(withToday.consecutiveWorkDays).toBe(4); // 7, 8, 9, 10
    expect(input.alertness?.kssOffset).toBeUndefined(); // besok: belum ada Cek Waras
  });

  it("merencanakan HARI INI: KSS Cek Waras hari ini jadi kalibrasi (memudar)", () => {
    const input = toPlanInput({ date: new Date(2026, 11, 10), settings, checkins, shifts, breaks: [] });
    expect(input.alertness?.kssOffset).toBeGreaterThan(0); // lapor KSS 8, lebih ngantuk dari perkiraan model
    expect(input.alertness?.kssOffsetAt?.toISOString()).toBe(iso(10, 5.75));
    const plan = buildPlan(input);
    expect(plan.reasons).toContain("MULAI_LEBIH_SIANG");
  });

  it("merencanakan BESOK tanpa catatan tidur malam ini → diasumsikan tidur normal, mulai sesuai biasanya", () => {
    const plan = buildPlan(toPlanInput({ date: new Date(2026, 11, 11), settings, checkins, shifts, breaks: [] }));
    expect(plan.blocks.find((b) => b.kind === "narik")!.start.getHours()).toBe(6);
    expect(plan.reasons).not.toContain("MULAI_LEBIH_SIANG");
  });

  it("planToRow menyimpan waktu sebagai ISO", () => {
    const plan = buildPlan(toPlanInput({ date: new Date(2026, 11, 11), settings, checkins, shifts, breaks: [] }));
    const row = planToRow(plan, { id: "p1", userId: "u1", source: "auto", pikiran: null, prediksiPikiranTinggi: false, now: new Date(iso(10, 20)) });
    expect(row.date).toBe("2026-12-11");
    expect(typeof row.blocks[0]!.start).toBe("string");
    expect(new Date(row.blocks[0]!.start).getHours()).toBe(6);
  });
});

describe("sleepsFromCheckins", () => {
  it("melewati Cek Waras tanpa jam tidur, urut menurut waktu", () => {
    const s = sleepsFromCheckins([checkin(9, 3, [21.5, 5.5]), checkin(8, 3, null), checkin(7, 3, [22, 5])]);
    expect(s).toHaveLength(2);
    expect(+s[0]!.start).toBeLessThan(+s[1]!.start);
  });
});

describe("Pikiran dari data tersimpan", () => {
  const shifts = [shift("s7", 7, 6, 17), shift("s8", 8, 6, 17), shift("s9", 9, 6, 17)];
  const checkins = [checkin(7, 3, [21.5, 5.5]), checkin(8, 3, [23, 4.5]), { ...checkin(9, 4, [0.5, 5]), mood: 4 as const, triggers: ["akun_anyep", "utang"] as Checkin["triggers"] }];

  it("dailyRecordsFrom: jam kerja, tidur, suasana hati, pemicu, hari berturut-turut", () => {
    const r = dailyRecordsFrom({ checkins, shifts, breaks: [], from: new Date(2026, 11, 7), to: new Date(2026, 11, 10) });
    expect(r.map((x) => x.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"]);
    expect(r[0]).toMatchObject({ workHours: 11, sleepHours: 8, mood: 3, consecutiveWorkDays: 1 });
    expect(r[2]).toMatchObject({ mood: 4, triggerCount: 2, consecutiveWorkDays: 3, sleepHours: 4.5 });
    expect(r[3]).toMatchObject({ workHours: null, mood: null }); // tidak ada data sama sekali
  });

  it("pikiranSummary: hari berat + tidur pendek → kuning/merah & prediksi tinggi", () => {
    const r = dailyRecordsFrom({ checkins, shifts, breaks: [], from: new Date(2026, 11, 7), to: new Date(2026, 11, 9) });
    const sum = pikiranSummary(r);
    expect(sum.prediction.level).toBe("tinggi");
    expect(sum.indicator).toBe("merah"); // suasana hati 4 + prediksi tinggi
  });

  it("toPlanInput otomatis meringankan jadwal saat Pikiran hari ini berat", () => {
    const heavyToday = [...checkins, { ...checkin(10, 3, [21.5, 5.5]), mood: 5 as const }];
    const input = toPlanInput({ date: new Date(2026, 11, 10), settings, checkins: heavyToday, shifts, breaks: [] });
    expect(input.pikiran).toBe("berat");
    expect(buildPlan(input).reasons).toContain("LEBIH_RINGAN_PIKIRAN");
  });

  it("isian manual pikiran/prediksi tetap dihormati", () => {
    const input = toPlanInput({ date: new Date(2026, 11, 10), settings, checkins, shifts, breaks: [], pikiran: "ringan", prediksiPikiranTinggi: false });
    expect(input.pikiran).toBe("ringan");
    expect(input.prediksiPikiranTinggi).toBe(false);
  });
});
