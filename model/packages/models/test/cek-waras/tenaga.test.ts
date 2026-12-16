import { describe, expect, it } from "vitest";
import { SOURCES, TENAGA_THRESHOLDS, assessTenaga, explainTenaga } from "../../src";

const eyeOk = { quality: "ok" as const, baseline: "normal" as const, longClosureCount: 0, nodCount: 0 };

describe("Indikator Tenaga — ambang bersumber", () => {
  it("setiap ambang punya sumber yang terdaftar", () => {
    for (const t of Object.values(TENAGA_THRESHOLDS)) for (const k of t.source) expect(SOURCES[k]).toBeDefined();
  });

  it("KSS: ≤5 hijau (tidur cukup), 6 kuning, ≥7 merah", () => {
    expect(assessTenaga({ kss: 5, sleepHours: 7.5 }).level).toBe("hijau");
    expect(assessTenaga({ kss: 6, sleepHours: 7.5 }).level).toBe("kuning");
    expect(assessTenaga({ kss: 7, sleepHours: 8 }).level).toBe("merah");
  });

  it("tidur: ≥7 hijau, 5 sampai <7 kuning, <5 merah (Tefft 2016)", () => {
    expect(assessTenaga({ kss: 3, sleepHours: 7 }).level).toBe("hijau");
    expect(assessTenaga({ kss: 3, sleepHours: 6.5 }).level).toBe("kuning");
    expect(assessTenaga({ kss: 3, sleepHours: 5 }).level).toBe("kuning");
    expect(assessTenaga({ kss: 3, sleepHours: 4.5 }).level).toBe("merah");
  });

  it("Tes Reaksi & Cek Mata: satu jauh lebih buruk → kuning; keduanya → merah", () => {
    expect(assessTenaga({ kss: 3, sleepHours: 8, pvt: "much_worse", eye: eyeOk }).level).toBe("kuning");
    expect(assessTenaga({ kss: 3, sleepHours: 8, pvt: "normal", eye: { ...eyeOk, baseline: "much_worse" } }).level).toBe("kuning");
    const both = assessTenaga({ kss: 3, sleepHours: 8, pvt: "much_worse", eye: { ...eyeOk, baseline: "much_worse" } });
    expect(both.level).toBe("merah");
    expect(both.sources).toContain("produk");
  });

  it("'worse' biasa (z 1,645–1,96) tidak mengubah warna; tanda jelas kamera → kuning; kualitas buruk diabaikan", () => {
    expect(assessTenaga({ kss: 3, sleepHours: 8, pvt: "worse" }).level).toBe("hijau");
    expect(assessTenaga({ kss: 3, sleepHours: 8, eye: { ...eyeOk, longClosureCount: 1 } }).level).toBe("kuning");
    // terangguk tidak dipakai (ambang deteksi belum bersumber)
    expect(assessTenaga({ kss: 3, sleepHours: 8, eye: { ...eyeOk, nodCount: 2 } }).level).toBe("hijau");
    expect(assessTenaga({ kss: 3, sleepHours: 8, eye: { ...eyeOk, quality: "poor", longClosureCount: 3 } }).level).toBe("hijau");
  });

  it("KESELAMATAN: data kurang tidak pernah ditebak hijau; mata baik tidak membuat hijau", () => {
    expect(assessTenaga({ kss: null, sleepHours: 8 }).level).toBeNull();
    expect(assessTenaga({ kss: 3, sleepHours: null, eye: eyeOk, pvt: "normal" }).level).toBeNull();
    expect(assessTenaga({ kss: null, sleepHours: 4 }).level).toBe("merah");
  });

  it("penjelasan menyebut alasan & saran tanpa menambah jam", () => {
    const t = explainTenaga(assessTenaga({ kss: 6, sleepHours: 6 }));
    expect(t).toMatch(/Tenaga kuning karena ada tanda ngantuk dan tidurmu kurang dari 7 jam/);
    expect(t).not.toMatch(/tambah|lanjut terus/);
  });
});
