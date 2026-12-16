import { describe, expect, it } from "vitest";
import { PHQ4_ITEMS, PHQ4_THRESHOLDS, SOURCES, scorePhq4, shouldOfferPhq4, PHQ4_RESULT_TEXT } from "../../src";

describe("PHQ-4", () => {
  it("setiap butir & ambang bersumber", () => {
    for (const it of PHQ4_ITEMS) expect(SOURCES[it.source]).toBeDefined();
    for (const t of Object.values(PHQ4_THRESHOLDS)) for (const k of t.source) expect(SOURCES[k]).toBeDefined();
  });

  it("susunan: butir 1–2 cemas (GAD-2), 3–4 depresi (PHQ-2)", () => {
    expect(PHQ4_ITEMS.map((i) => i.scale)).toEqual(["GAD-2", "GAD-2", "PHQ-2", "PHQ-2"]);
  });

  it("subskala ≥ 3 → positif; keduanya < 3 → tidak menonjol", () => {
    expect(scorePhq4([1, 1, 1, 1])).toMatchObject({ anxiety: 2, depression: 2, total: 4, outcome: "tidak_menonjol" });
    expect(scorePhq4([2, 1, 0, 0])).toMatchObject({ anxietyPositive: true, depressionPositive: false, outcome: "lanjut" });
    expect(scorePhq4([0, 0, 3, 0])).toMatchObject({ depressionPositive: true, outcome: "lanjut" });
  });

  it("total 4 tapi tersebar (2+2) TIDAK positif; skor dihitung per subskala, bukan total", () => {
    expect(scorePhq4([1, 1, 1, 1]).outcome).toBe("tidak_menonjol");
  });

  it("butir dilewati / nilai tidak sah → tidak dihitung", () => {
    expect(scorePhq4([1, null, 1, 1]).outcome).toBe("belum_lengkap");
    expect(scorePhq4([4, 0, 0, 0]).complete).toBe(false);
  });

  it("ditawarkan saat Pikiran merah, tidak < 14 hari, tidak saat krisis", () => {
    const base = { today: "2026-12-11", lastTakenDate: null, crisisActive: false };
    expect(shouldOfferPhq4({ ...base, pikiranToday: "merah" }).offer).toBe(true);
    expect(shouldOfferPhq4({ ...base, pikiranToday: "kuning" }).offer).toBe(false);
    expect(shouldOfferPhq4({ ...base, pikiranToday: "merah", lastTakenDate: "2026-12-01" }).reason).toBe("baru_diisi");
    expect(shouldOfferPhq4({ ...base, pikiranToday: "merah", lastTakenDate: "2026-11-27" }).offer).toBe(true);
    expect(shouldOfferPhq4({ ...base, pikiranToday: "merah", crisisActive: true }).offer).toBe(false);
  });

  it("teks hasil tanpa istilah diagnosis", () => {
    expect(Object.values(PHQ4_RESULT_TEXT).join(" ")).not.toMatch(/kamu (mengalami|menderita)|depresi|gangguan/i);
  });
});
