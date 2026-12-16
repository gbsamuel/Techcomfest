import { describe, expect, it } from "vitest";
import type { SleepEpisode } from "../../src/jadwal/alertness";
import { SCHEDULE_RULES, buildPlan, explainPlan, validatePlan, type Plan, type PlanBlock, type PlanInput } from "../../src/jadwal/scheduler";

const at = (d: number, h: number) => new Date(2026, 11, d, Math.floor(h), Math.round((h % 1) * 60));
const nights = (d0: number, n: number, startH: number, endH: number): SleepEpisode[] =>
  Array.from({ length: n }, (_, i) => ({ start: at(d0 + i, startH), end: at(d0 + i + 1, endH) }));

/** Pengemudi biasa: tidur 21.30–05.30, mulai narik 06.00. Rencana untuk 10 Des. */
const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  date: at(10, 0),
  startHour: 6,
  sleeps: nights(6, 4, 21.5, 5.5),
  ...over,
});

const hours = (b: PlanBlock) => (+b.end - +b.start) / 3_600_000;
const work = (p: Plan) => p.blocks.filter((b) => b.kind === "narik");
const breaks = (p: Plan) => p.blocks.filter((b) => b.kind === "istirahat");
const nextStart = (p: Plan, h = 6) => new Date(+p.date + 24 * 3_600_000 + h * 3_600_000);

/** Semua batas keras harus lolos. */
function expectHardRules(p: Plan, h = 6) {
  expect(validatePlan(p.blocks, { capHours: p.capHours, drowsyWindows: p.drowsyWindows, nextStart: nextStart(p, h) })).toEqual([]);
}

describe("buildPlan — batas keras", () => {
  it("hari biasa: 8 jam narik, istirahat ≥30 mnt tiap ≤4 jam, tidur ≥7 jam", () => {
    const p = buildPlan(base());
    expect(p.workHours).toBe(8);
    expect(p.reasons).toContain("BATAS_HARIAN");
    expect(breaks(p).length).toBeGreaterThanOrEqual(1);
    expect(breaks(p).every((b) => hours(b) * 60 >= SCHEDULE_RULES.minBreakMinutes)).toBe(true);
    expectHardRules(p);
  });

  it("tidak pernah melebihi jam narik biasanya (tidak menambah jam)", () => {
    const p = buildPlan(base({ usualWorkHours: 6 }));
    expect(p.workHours).toBe(6);
    expect(p.reasons).toContain("TIDAK_MENAMBAH_JAM");
    expectHardRules(p);
  });

  it("batas dimatikan & kebiasaan belum ada → tetap tidak lebih dari 8 jam (tidak menambah jam)", () => {
    expect(buildPlan(base({ dailyLimitHours: null })).workHours).toBeLessThanOrEqual(8);
  });

  it("Pikiran berat → lebih ringan: jam berkurang, istirahat lebih panjang, rentang ≤3 jam", () => {
    const normal = buildPlan(base());
    const berat = buildPlan(base({ pikiran: "berat" }));
    expect(berat.workHours).toBe(normal.workHours - SCHEDULE_RULES.lighterReduceHours);
    expect(berat.reasons).toContain("LEBIH_RINGAN_PIKIRAN");
    expect(breaks(berat).every((b) => hours(b) >= 1)).toBe(true);
    expect(work(berat).every((b) => hours(b) <= SCHEDULE_RULES.lighterMaxStretchHours)).toBe(true);
    expectHardRules(berat);
  });

  it("Prediksi Pikiran besok tinggi juga meringankan jadwal", () => {
    expect(buildPlan(base({ prediksiPikiranTinggi: true })).reasons).toContain("LEBIH_RINGAN_PIKIRAN");
  });

  it("tidak narik di zona ngantuk berat: semalam cuma tidur 3 jam (02.30–05.30)", () => {
    const p = buildPlan(base({ sleeps: [...nights(6, 3, 21.5, 5.5), { start: at(10, 2.5), end: at(10, 5.5) }] }));
    expectHardRules(p);
    for (const b of work(p)) for (const w of p.drowsyWindows) expect(+b.start < +w.end && +b.end > +w.start).toBe(false);
  });

  it("mulai besok pagi sekali (04.00) → selesai cukup awal untuk tidur ≥7 jam", () => {
    const p = buildPlan(base({ nextStartHour: 4 }));
    expectHardRules(p, 4);
    const last = work(p).at(-1)!;
    expect((+nextStart(p, 4) - +last.end) / 3_600_000).toBeGreaterThanOrEqual(7.5);
  });

  it("7 hari tanpa libur → saran libur", () => {
    const p = buildPlan(base({ consecutiveWorkDays: 6 }));
    expect(p.suggestDayOff).toBe(true);
    expect(explainPlan(p)[0]).toMatch(/libur/);
  });
});

describe("buildPlan — penempatan istirahat", () => {
  const hh = (d: Date) => d.getHours() + d.getMinutes() / 60;

  it("hari biasa 8 jam: istirahat seminimal mungkin dan rata (06–10, istirahat, 10.30–14.30)", () => {
    const p = buildPlan(base());
    expect(work(p).map((b) => [hh(b.start), hh(b.end)])).toEqual([
      [6, 10],
      [10.5, 14.5],
    ]);
    expect(breaks(p)).toHaveLength(1);
  });

  it("jam yang ditandai sepi menarik istirahat ke sana (dalam batas ±1 jam)", () => {
    const tanpa = buildPlan(base({ usualWorkHours: 6 }));
    expect(hh(breaks(tanpa)[0]!.start)).toBe(9); // rata: 3 jam + 3 jam
    const dengan = buildPlan(base({ usualWorkHours: 6, quietHours: [8] }));
    const b = breaks(dengan)[0]!;
    expect(hh(b.start)).toBeGreaterThanOrEqual(8);
    expect(hh(b.end)).toBeLessThanOrEqual(9); // seluruh istirahat di dalam jam sepi 08.00–09.00
    expect(b.reasons).toContain("ISTIRAHAT_JAM_SEPI");
    expectHardRules(dengan);
  });

  it("bila ada jam yang jelas lebih rawan ngantuk (sore → malam), istirahat digeser ke sana", () => {
    // Narik sore–malam (mulai 16.00): menurut model, makin malam makin ngantuk.
    const p = buildPlan(base({ startHour: 16, usualWorkHours: 6, nextStartHour: 9 }));
    const b = breaks(p)[0]!;
    expect(hh(b.start)).toBeGreaterThan(19); // lebih akhir dari posisi rata 19.00
    expect(b.reasons).toContain("ISTIRAHAT_JAM_RAWAN");
    expectHardRules(p, 9);
  });

  it("tidak ada alasan kuat → istirahat tetap di posisi rata (tidak digeser asal-asalan)", () => {
    const p = buildPlan(base({ usualWorkHours: 6 }));
    expect(breaks(p)[0]!.reasons).toEqual(["ISTIRAHAT_ATURAN_4_JAM"]);
  });
});

describe("validatePlan — jadwal yang digeser pengemudi", () => {
  const p = buildPlan(base());
  const opts = { capHours: p.capHours, drowsyWindows: p.drowsyWindows, nextStart: nextStart(p) };

  it("narik 5 jam tanpa istirahat → ditolak", () => {
    const blocks: PlanBlock[] = [{ kind: "narik", start: at(10, 6), end: at(10, 11), reasons: [] }];
    expect(validatePlan(blocks, opts).map((v) => v.code)).toContain("LEBIH_4_JAM_TANPA_ISTIRAHAT");
  });

  it("jeda 15 menit tidak dihitung istirahat", () => {
    const blocks: PlanBlock[] = [
      { kind: "narik", start: at(10, 6), end: at(10, 9), reasons: [] },
      { kind: "narik", start: at(10, 9.25), end: at(10, 11), reasons: [] },
    ];
    expect(validatePlan(blocks, opts).map((v) => v.code)).toContain("LEBIH_4_JAM_TANPA_ISTIRAHAT");
  });

  it("melebihi batas & selesai terlalu malam → ditolak", () => {
    const blocks: PlanBlock[] = [
      { kind: "narik", start: at(10, 14), end: at(10, 18), reasons: [] },
      { kind: "narik", start: at(10, 18.5), end: at(10, 22.5), reasons: [] },
      { kind: "narik", start: at(10, 23), end: at(10, 23.5), reasons: [] },
    ];
    const codes = validatePlan(blocks, opts).map((v) => v.code);
    expect(codes).toContain("MELEBIHI_BATAS");
    expect(codes).toContain("TIDUR_KURANG_7_JAM");
  });
});

describe("kalibrasi pagi (Cek Waras) ikut memengaruhi jadwal", () => {
  it("tidur 3 jam + KSS laporan pagi tinggi → mulai lebih siang & tetap tidak narik di zona ngantuk", () => {
    const short = [...nights(6, 3, 21.5, 5.5), { start: at(10, 2.5), end: at(10, 5.5) }];
    const tanpa = buildPlan(base({ sleeps: short }));
    // pengemudi lapor jauh lebih ngantuk saat Cek Waras 06.00; geseran memudar (waktu paruh 4 jam)
    const dengan = buildPlan(base({ sleeps: short, alertness: { kssOffset: 2.5, kssOffsetAt: at(10, 6) } }));
    expect(work(dengan)[0]!.start.getTime()).toBeGreaterThan(work(tanpa)[0]!.start.getTime());
    expect(dengan.reasons).toContain("MULAI_LEBIH_SIANG");
    expectHardRules(dengan);
  });

  it("ngantuk berat sepanjang hari (geseran konstan maksimal) → tidak ada jam narik + saran istirahat", () => {
    const short = [...nights(6, 3, 21.5, 5.5), { start: at(10, 2.5), end: at(10, 5.5) }];
    const p = buildPlan(base({ sleeps: short, alertness: { kssOffset: 3 } }));
    expect(work(p)).toHaveLength(0);
    expect(p.reasons).toContain("TIDAK_ADA_JAM_AMAN");
    expect(explainPlan(p)[0]).toMatch(/istirahat dulu/);
  });

  it("penjelasan jadwal ringan menyebut batas 3 jam, bukan 4", () => {
    expect(explainPlan(buildPlan(base({ pikiran: "berat", usualWorkHours: 6 }))).join(" ")).toMatch(/3 jam narik tanpa jeda/);
  });
});

describe("explainPlan", () => {
  it("menjelaskan dengan kalimat sehari-hari, tanpa klaim pendapatan", () => {
    const lines = explainPlan(buildPlan(base({ quietHours: [12, 13] })));
    expect(lines.join(" ")).toMatch(/Narik .* jam/);
    expect(lines.join(" ")).toMatch(/Istirahat/);
    expect(lines.join(" ")).toMatch(/Tidur jam/);
    expect(lines.join(" ")).not.toMatch(/pendapatan|untung|rupiah|Rp/i);
  });
});
