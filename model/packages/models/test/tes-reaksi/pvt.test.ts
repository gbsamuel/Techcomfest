import { describe, expect, it } from "vitest";
import {
  PVTB_DEFAULTS,
  buildBaseline,
  classifyRt,
  compareToBaseline,
  dominantDeviceKind,
  drawIsi,
  drawStimulusPosition,
  median,
  resolveConfig,
  summarizePvt,
  type PvtSummary,
  type PvtTrial,
} from "../../src/tes-reaksi/pvt";

const trial = (index: number, rtMs: number | null, outcome: PvtTrial["outcome"]): PvtTrial => ({
  index,
  isiMs: 2000,
  rtMs,
  outcome,
});

describe("konfigurasi", () => {
  it("default mengikuti PVT-B: 3 menit, lapse 355 ms", () => {
    expect(PVTB_DEFAULTS.durationMs).toBe(180_000);
    expect(PVTB_DEFAULTS.lapseThresholdMs).toBe(355);
  });

  it("menolak konfigurasi yang tidak masuk akal", () => {
    expect(() => resolveConfig({ isiMinMs: 5000, isiMaxMs: 1000 })).toThrow();
    expect(() => resolveConfig({ falseStartThresholdMs: 400 })).toThrow();
    expect(() => resolveConfig({ timeoutMs: 100 })).toThrow();
  });

  it("boleh menyingkat durasi untuk uji cepat", () => {
    expect(resolveConfig({ durationMs: 30_000 }).durationMs).toBe(30_000);
  });
});

describe("drawIsi", () => {
  it("selalu dalam rentang 1–4 detik", () => {
    expect(drawIsi(() => 0)).toBe(1000);
    expect(drawIsi(() => 0.999999)).toBe(4000);
    for (let i = 0; i < 200; i++) {
      const isi = drawIsi(Math.random);
      expect(isi).toBeGreaterThanOrEqual(1000);
      expect(isi).toBeLessThanOrEqual(4000);
    }
  });

  it("menolak rng yang keluar rentang", () => {
    expect(() => drawIsi(() => 1)).toThrow();
    expect(() => drawIsi(() => -0.1)).toThrow();
  });
});

describe("drawStimulusPosition", () => {
  it("bawaan: acak di area tengah, tidak menempel tepi", () => {
    for (let i = 0; i < 300; i++) {
      const p = drawStimulusPosition(Math.random);
      expect(p.x).toBeGreaterThanOrEqual(0.15);
      expect(p.x).toBeLessThanOrEqual(0.85);
      expect(p.y).toBeGreaterThanOrEqual(0.15);
      expect(p.y).toBeLessThanOrEqual(0.85);
    }
  });

  it("benar-benar berpindah dari posisi sebelumnya", () => {
    let prev = drawStimulusPosition(Math.random);
    let tooClose = 0;
    for (let i = 0; i < 300; i++) {
      const p = drawStimulusPosition(Math.random, PVTB_DEFAULTS, prev);
      if (Math.hypot(p.x - prev.x, p.y - prev.y) < 0.2) tooClose++;
      prev = p;
    }
    expect(tooClose).toBeLessThan(5); // hampir tidak pernah muncul di tempat yang sama
  });

  it("mode center (PVT-B asli) selalu di tengah", () => {
    expect(drawStimulusPosition(Math.random, resolveConfig({ stimulusPlacement: "center" }))).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("classifyRt", () => {
  it("memisahkan false start, valid, lapse, timeout", () => {
    expect(classifyRt(50)).toBe("false_start");
    expect(classifyRt(99)).toBe("false_start");
    expect(classifyRt(100)).toBe("valid");
    expect(classifyRt(354)).toBe("valid");
    expect(classifyRt(355)).toBe("lapse");
    expect(classifyRt(29_999)).toBe("lapse");
    expect(classifyRt(30_000)).toBe("timeout");
  });

  it("menolak angka tidak valid", () => {
    expect(() => classifyRt(-1)).toThrow();
    expect(() => classifyRt(Number.NaN)).toThrow();
  });
});

describe("median & dominantDeviceKind", () => {
  it("median ganjil, genap, kosong", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("memilih jenis input terbanyak", () => {
    expect(dominantDeviceKind(["touch", "touch", "mouse"])).toBe("touch");
    expect(dominantDeviceKind([])).toBe("unknown");
  });
});

describe("summarizePvt", () => {
  it("menghitung lapse, false start, median, dan skor", () => {
    const trials: PvtTrial[] = [
      trial(0, 250, "valid"),
      trial(1, 300, "valid"),
      trial(2, 400, "lapse"),
      trial(3, null, "false_start"), // menekan sebelum stimulus
      trial(4, 60, "false_start"), // terlalu cepat setelah stimulus
      trial(5, 30_000, "timeout"),
    ];
    const s = summarizePvt(trials, "touch");
    expect(s.stimulusCount).toBe(5); // semua kecuali false start pra-stimulus
    expect(s.validCount).toBe(2);
    expect(s.lapses).toBe(2); // lapse + timeout
    expect(s.falseStarts).toBe(2);
    expect(s.medianRtMs).toBe(350); // median dari 250, 300, 400, 30000
    expect(s.performanceScore).toBeCloseTo(1 - 4 / 5);
    expect(s.meanResponseSpeed).toBeCloseTo((1000 / 250 + 1000 / 300 + 1000 / 400 + 1000 / 30_000) / 4);
  });

  it("sesi kosong tidak error", () => {
    const s = summarizePvt([], "mouse");
    expect(s.medianRtMs).toBeNull();
    expect(s.performanceScore).toBeNull();
    expect(s.meanResponseSpeed).toBeNull();
  });
});

describe("garis dasar & perbandingan", () => {
  const session = (medianRtMs: number, lapses: number, deviceKind: PvtSummary["deviceKind"] = "touch"): PvtSummary => ({
    deviceKind,
    stimulusCount: 40,
    validCount: 40 - lapses,
    lapses,
    falseStarts: 0,
    medianRtMs,
    meanResponseSpeed: 1000 / medianRtMs,
    performanceScore: 1 - lapses / 40,
  });

  const history = [session(280, 1), session(290, 0), session(285, 1), session(295, 2), session(275, 1)];

  it("butuh minimal 2 sesi (simpangan baku) dengan perangkat yang sama", () => {
    expect(buildBaseline(history.slice(0, 1), "touch")).toBeNull();
    expect(buildBaseline(history.slice(0, 2), "touch")?.sessions).toBe(2);
    expect(buildBaseline(history, "mouse")).toBeNull();
    expect(buildBaseline(history, "touch")?.sessions).toBe(5);
  });

  it("sesi biasa → normal", () => {
    const b = buildBaseline(history, "touch");
    expect(compareToBaseline(session(287, 1), b).status).toBe("normal");
  });

  it("jauh lebih lambat dan banyak lapse → much_worse", () => {
    const b = buildBaseline(history, "touch");
    const r = compareToBaseline(session(380, 6), b);
    expect(r.status).toBe("much_worse");
    if (r.status !== "no_baseline") expect(r.reasons.length).toBeGreaterThan(0);
  });

  it("perangkat berbeda atau garis dasar belum ada → no_baseline", () => {
    const b = buildBaseline(history, "touch");
    expect(compareToBaseline(session(300, 1, "mouse"), b).status).toBe("no_baseline");
    expect(compareToBaseline(session(300, 1), null).status).toBe("no_baseline");
  });

  it("garis dasar yang sangat seragam tidak membuat z meledak", () => {
    const flat = [session(300, 0), session(300, 0), session(300, 0)];
    const b = buildBaseline(flat, "touch");
    // 305 ms hanya ~1,7% lebih lambat: tidak boleh langsung "much_worse"
    expect(compareToBaseline(session(305, 0), b).status).toBe("normal");
    // sd lapse minimum = 1 kejadian. Dengan 3 sesi, ambang interval prediksi = t(0,975; 2)·√(4/3) ≈ 4,97 sd:
    // 2 lapse tambahan masih dalam variasi; 5 lapse tambahan → "much_worse" [prediksiT]
    expect(compareToBaseline(session(300, 2), b).status).toBe("normal");
    expect(compareToBaseline(session(300, 5), b).status).toBe("much_worse");
  });
});
