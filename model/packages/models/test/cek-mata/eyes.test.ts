import { describe, expect, it } from "vitest";
import { assessTenaga } from "../../src/cek-waras/tenaga";
import {
  EAR_INDICES,
  assessEyeFatigue,
  qualityNote,
  detectNods,
  detectYawns,
  detectBlinks,
  eyeGuidance,
  poseFromMatrix,
  poseOk,
  samplesToCsv,
  autoCalibrate,
  buildEyeBaseline,
  calibrateEyes,
  closureOf,
  compareEyeToBaseline,
  computeEyeMetrics,
  earFromLandmarks,
  eyeAspectRatio,
  type EyeCalibration,
  type EyeMetrics,
  type EyeSample,
  type Point,
} from "../../src/cek-mata/eyes";

const FPS = 30;
/** Sampel `fps` selama `seconds`, dengan fungsi skor kedip & EAR per waktu. */
function series(
  seconds: number,
  blinkAt: (tMs: number) => number | null,
  ear: (tMs: number) => number | null = () => 0.3,
  fps = FPS,
): EyeSample[] {
  const out: EyeSample[] = [];
  const step = 1000 / fps;
  for (let t = 0; t < seconds * 1000; t += step) out.push({ tMs: t, blink: blinkAt(t), ear: ear(t) });
  return out;
}

/** Kedipan berbentuk segitiga: naik ke `peak` lalu turun, total `durMs`. */
const blinkShape = (t: number, start: number, durMs: number, base: number, peak: number) => {
  if (t < start || t >= start + durMs) return null;
  const half = durMs / 2;
  const k = t - start < half ? (t - start) / half : (start + durMs - t) / half;
  return base + (peak - base) * k;
};

describe("EAR", () => {
  it("mata terbuka > mata tertutup", () => {
    const open = eyeAspectRatio([
      { x: 0, y: 0 }, { x: 10, y: -6 }, { x: 20, y: -6 }, { x: 30, y: 0 }, { x: 20, y: 6 }, { x: 10, y: 6 },
    ]);
    const closed = eyeAspectRatio([
      { x: 0, y: 0 }, { x: 10, y: -1 }, { x: 20, y: -1 }, { x: 30, y: 0 }, { x: 20, y: 1 }, { x: 10, y: 1 },
    ]);
    expect(open).toBeCloseTo(0.4);
    expect(closed).toBeCloseTo(2 / 30);
  });

  it("lebar mata nol → null", () => {
    const p: Point = { x: 1, y: 1 };
    expect(eyeAspectRatio([p, p, p, p, p, p])).toBeNull();
  });

  it("earFromLandmarks memakai skala gambar dan butuh semua titik", () => {
    const lm: Point[] = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    const setEye = (idx: readonly number[], cx: number) => {
      const shape = [[-15, 0], [-5, -3], [5, -3], [15, 0], [5, 3], [-5, 3]];
      idx.forEach((i, k) => (lm[i] = { x: (cx + shape[k]![0]!) / 640, y: (240 + shape[k]![1]!) / 480 }));
    };
    setEye(EAR_INDICES.right, 260);
    setEye(EAR_INDICES.left, 380);
    expect(earFromLandmarks(lm, 640, 480)).toBeCloseTo(0.2);
    expect(earFromLandmarks(lm.slice(0, 100), 640, 480)).toBeNull();
  });
});

describe("kalibrasi", () => {
  it("manual: median jendela terbuka & terpejam", () => {
    const c = calibrateEyes(series(2, () => 0.06), series(2, () => 0.42));
    expect(c).toMatchObject({ source: "blendshape", method: "manual" });
    expect(c!.open).toBeCloseTo(0.06);
    expect(c!.closed).toBeCloseTo(0.42);
  });

  it("gagal kalau mata ternyata tidak terpejam atau wajah hilang", () => {
    expect(calibrateEyes(series(2, () => 0.06), series(2, () => 0.1))).toBeNull(); // selisih < 0,15
    expect(calibrateEyes(series(2, () => 0.06), series(2, () => null, () => null))).toBeNull();
  });

  it("jatuh ke EAR bila blendshape tidak membedakan", () => {
    const c = calibrateEyes(series(2, () => 0.1, () => 0.3), series(2, () => 0.12, () => 0.12));
    expect(c?.source).toBe("ear");
  });

  it("closureOf menormalisasi ke 0..1 (blendshape & EAR)", () => {
    const b: EyeCalibration = { source: "blendshape", open: 0.05, closed: 0.45, method: "manual" };
    expect(closureOf({ tMs: 0, blink: 0.05, ear: null }, b)).toBe(0);
    expect(closureOf({ tMs: 0, blink: 0.25, ear: null }, b)).toBeCloseTo(0.5);
    expect(closureOf({ tMs: 0, blink: 0.9, ear: null }, b)).toBe(1);
    const e: EyeCalibration = { source: "ear", open: 0.3, closed: 0.1, method: "manual" };
    expect(closureOf({ tMs: 0, blink: null, ear: 0.2 }, e)).toBeCloseTo(0.5);
  });

  it("auto: terpejam minimal terbuka + 0,25 bila tidak ada kedipan", () => {
    const c = autoCalibrate(series(10, () => 0.05));
    expect(c!.method).toBe("auto");
    expect(c!.closed).toBeCloseTo(0.3);
  });
});

describe("computeEyeMetrics — kasus yang dilaporkan user (9 Des)", () => {
  // Skor kedip orang ini: mata terbuka ±0,05, kedip penuh hanya sampai ±0,40.
  // Kode lama (ambang mutlak 0,5) melewatkan SEMUA kedipan ini.
  const calib: EyeCalibration = { source: "blendshape", open: 0.05, closed: 0.4, method: "manual" };
  const blinkStarts = [2000, 5000, 8000, 11000, 14000, 17000, 20000, 23000];
  const lowPeakBlinks = series(30, (t) => {
    for (const s of blinkStarts) {
      const v = blinkShape(t, s, 200, 0.05, 0.4);
      if (v !== null) return v;
    }
    return 0.05;
  });

  it("dengan kalibrasi manual: 8 kedipan singkat terdeteksi semua", () => {
    const m = computeEyeMetrics(lowPeakBlinks, {}, calib);
    expect(m.blinkCount).toBe(8);
    expect(m.longBlinkCount).toBe(0);
    expect(m.calibration?.method).toBe("manual");
  });

  it("tanpa kalibrasi manual: perkiraan otomatis tetap menangkap sebagian besar", () => {
    const m = computeEyeMetrics(lowPeakBlinks);
    expect(m.calibration?.method).toBe("auto");
    expect(m.blinkCount).toBeGreaterThanOrEqual(6);
  });

  it("mata sayu (setengah terpejam lama) tercatat di droopyRatio, bukan sebagai kedipan", () => {
    // 10 dtk pertama normal, 20 dtk berikutnya setengah terpejam (skor 0,22 ≈ ketertutupan 0,5)
    const m = computeEyeMetrics(series(30, (t) => (t < 10_000 ? 0.05 : 0.22)), {}, calib);
    expect(m.droopyRatio!).toBeGreaterThan(0.6);
    expect(m.perclos!).toBeLessThan(0.05); // belum "tertutup" menurut P80
    expect(m.meanClosure!).toBeGreaterThan(0.3);
  });

  it("histeresis: getaran kecil di sekitar ambang tidak dihitung berkali-kali", () => {
    // Ketertutupan naik ke 0,6, lalu bergetar 0,45 ↔ 0,55 selama ±300 ms, lalu kembali 0.
    // Ambang masuk 0,5 / keluar 0,35 → harus tetap 1 kedipan.
    const raw = (closure: number) => calib.open + closure * (calib.closed - calib.open);
    let frame = 0;
    const m = computeEyeMetrics(
      series(30, (t) => {
        if (t < 5000 || t >= 5330) return raw(0);
        frame++;
        if (frame === 1) return raw(0.6);
        return raw(frame % 2 === 0 ? 0.45 : 0.55);
      }),
      {},
      calib,
    );
    expect(m.blinkCount).toBe(1);
  });
});

describe("deteksi kedipan adaptif — sudut kamera berubah (keluhan user 9 Des)", () => {
  // Sudut kamera bergeser pelan selama 30 dtk: skor kedip "mata terbuka" naik dari 0,05 ke 0,35,
  // EAR turun dari 0,30 ke 0,20. Kedipan (200 ms) hanya menambah skor +0,25 / menurunkan EAR 35%.
  // Ambang tetap akan gagal (di akhir sesi, mata terbuka pun terlihat "setengah terpejam").
  const starts = Array.from({ length: 12 }, (_, i) => 1500 + i * 2400);
  const drift = (t: number) => t / 30_000; // 0 → 1
  const samples = series(
    30,
    (t) => {
      const base = 0.05 + 0.3 * drift(t);
      for (const s of starts) {
        const v = blinkShape(t, s, 200, base, base + 0.25);
        if (v !== null) return v;
      }
      return base;
    },
    (t) => {
      const base = 0.3 - 0.1 * drift(t);
      for (const s of starts) {
        const v = blinkShape(t, s, 200, base, base * 0.65);
        if (v !== null) return v;
      }
      return base;
    },
  );

  it("semua 12 kedipan terdeteksi walau garis dasar bergeser", () => {
    expect(detectBlinks(samples)).toHaveLength(12);
  });

  it("geseran pelan saja (tanpa kedip) tidak dihitung kedipan", () => {
    const onlyDrift = series(30, (t) => 0.05 + 0.3 * drift(t), (t) => 0.3 - 0.1 * drift(t));
    expect(detectBlinks(onlyDrift)).toHaveLength(0);
  });

  it("cukup dengan EAR saja (tanpa blendshape)", () => {
    const earOnly = samples.map((s) => ({ ...s, blink: null }));
    expect(detectBlinks(earOnly)).toHaveLength(12);
  });

  it("mata menyayu mendadak lalu bertahan → bukan kedipan, tercatat sebagai mata sayu", () => {
    const calib: EyeCalibration = { source: "blendshape", open: 0.05, closed: 0.45, method: "manual" };
    const s2 = series(30, (t) => (t < 10_000 ? 0.05 : 0.25)); // ketertutupan 0,5 setelah dtk 10
    expect(detectBlinks(s2)).toHaveLength(0);
    const m = computeEyeMetrics(s2, {}, calib);
    expect(m.droopyRatio!).toBeGreaterThan(0.6);
  });

  it("frame dengan kepala terlalu miring diabaikan", () => {
    const tilted = samples.map((s) => ({ ...s, yaw: s.tMs > 15_000 ? 40 : 5 }));
    const blinks = detectBlinks(tilted);
    expect(blinks.every((b) => b.startMs < 15_000)).toBe(true);
    const m = computeEyeMetrics(tilted);
    expect(m.poseRejectedRatio).toBeGreaterThan(0.4);
    expect(m.quality).toBe("poor"); // < 70% waktu valid
  });
});

describe("posisi kepala, cahaya, panduan, CSV", () => {
  it("poseFromMatrix: matriks identitas → 0°", () => {
    const p = poseFromMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])!;
    expect(Math.abs(p.yaw)).toBeLessThan(1e-9);
    expect(Math.abs(p.pitch)).toBeLessThan(1e-9);
  });

  it("poseFromMatrix: menoleh 30° terbaca ±30°", () => {
    const a = (30 * Math.PI) / 180;
    // rotasi sumbu Y, column-major
    const m = [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
    expect(Math.abs(poseFromMatrix(m)!.yaw)).toBeCloseTo(30, 5);
  });

  it("poseOk & eyeGuidance", () => {
    const base = { tMs: 0, ear: 0.3, blink: 0.05 };
    expect(poseOk({ ...base, yaw: 10, pitch: -10 })).toBe(true);
    expect(poseOk({ ...base, pitch: 35 })).toBe(false);
    expect(eyeGuidance({ ...base, yaw: 5, brightness: 120 })).toBe("ok");
    expect(eyeGuidance({ ...base, yaw: 40 })).toBe("face_straight");
    expect(eyeGuidance({ ...base, brightness: 20 })).toBe("too_dark");
    expect(eyeGuidance({ tMs: 0, ear: null, blink: null })).toBe("no_face");
    expect(eyeGuidance(null)).toBe("no_face");
  });

  it("CSV berisi header dan angka, tanpa data lain", () => {
    const csv = samplesToCsv([{ tMs: 1, ear: 0.3, blink: 0.05, yaw: 2, pitch: -3, brightness: 120, jaw: 0.1 }]);
    expect(csv.split("\n")[0]).toBe("t_ms,ear,blink,yaw_deg,pitch_deg,brightness,jaw");
    expect(csv.split("\n")[1]).toBe("1.0,0.3000,0.0500,2.0,-3.0,120,0.1000");
  });
});

describe("computeEyeMetrics — umum", () => {
  const calib: EyeCalibration = { source: "blendshape", open: 0.05, closed: 0.95, method: "manual" };

  it("mata terbuka terus → PERCLOS 0, tanpa kedipan", () => {
    const m = computeEyeMetrics(series(30, () => 0.05), {}, calib);
    expect(m.quality).toBe("ok");
    expect(m.perclos).toBe(0);
    expect(m.blinkCount).toBe(0);
  });

  it("kedipan biasa dan kedipan panjang", () => {
    const m = computeEyeMetrics(
      series(30, (t) => ((t >= 5000 && t < 5200) || (t >= 10000 && t < 10200) || (t >= 20000 && t < 20800) ? 0.95 : 0.05)),
      {},
      calib,
    );
    expect(m.blinkCount).toBe(3);
    expect(m.longBlinkCount).toBe(1);
    expect(m.perclos!).toBeGreaterThan(0.03);
    expect(m.perclos!).toBeLessThan(0.05);
  });

  it("wajah sering hilang → poor", () => {
    const m = computeEyeMetrics(
      series(30, (t) => (Math.floor(t / 1000) % 2 === 0 ? 0.05 : null), (t) => (Math.floor(t / 1000) % 2 === 0 ? 0.3 : null)),
      {},
      calib,
    );
    expect(m.quality).toBe("poor");
  });

  it("fps terlalu rendah → kedipan tidak dinilai (kualitas keadaan lambat tetap ok)", () => {
    const m = computeEyeMetrics(series(30, () => 0.05, () => 0.3, 5), { minValidSamples: 10 }, calib);
    expect(m.effectiveFps).toBeLessThan(10);
    expect(m.blinkReliable).toBe(false);
    expect(m.quality).toBe("ok");
  });

  it("data terlalu sedikit → insufficient", () => {
    const m = computeEyeMetrics(series(0.5, () => 0.05), {}, calib);
    expect(m.quality).toBe("insufficient");
    expect(m.perclos).toBeNull();
  });

  it("tanpa blendshape → EAR; terpejam 3 dtk jauh lebih lama dari kedipan lain (pencilan Tukey) = 'terpejam lama'", () => {
    const blinks = [2000, 5000, 8000, 16000, 20000, 25000];
    const m = computeEyeMetrics(
      series(30, () => null, (t) => (t >= 10000 && t < 13000 ? 0.03 : blinks.some((b) => t >= b && t < b + 200) ? 0.03 : 0.3)),
    );
    expect(m.source).toBe("ear");
    expect(m.longClosureCount).toBe(1);
  });

  it("terpejam lama TIDAK dinilai bila episode di sesi itu < 4 (kuartil tidak bermakna)", () => {
    const m = computeEyeMetrics(series(30, () => null, (t) => (t >= 10000 && t < 13000 ? 0.03 : 0.3)));
    expect(m.longClosureCount).toBe(0);
  });

  it("semua kedipan sama panjang (IQR 0): kedipan 1 frame lebih lama BUKAN pencilan", () => {
    const blinks = [2000, 5000, 8000, 11000, 14000];
    const m = computeEyeMetrics(
      series(20, () => null, (t) => (blinks.some((b) => t >= b && t < b + 200) || (t >= 17000 && t < 17234) ? 0.03 : 0.3)),
    );
    expect(m.longClosureCount).toBe(0);
  });
});

describe("menguap & kepala terangguk", () => {
  it("menguap = mulut terbuka lebar ≥1,5 dtk; bicara singkat tidak dihitung", () => {
    const s = series(30, () => 0.05).map((x) => ({
      ...x,
      jaw: (x.tMs >= 5000 && x.tMs < 9000) ? 0.8 : (x.tMs >= 15000 && x.tMs < 15400) ? 0.7 : 0.05, // menguap 4 dtk; bicara 0,4 dtk
    }));
    expect(detectYawns(s)).toHaveLength(1);
  });

  it("kepala terangguk = turun mendadak lalu kembali; ganti posisi permanen tidak dihitung", () => {
    const nod = series(30, () => 0.05).map((x) => ({
      ...x,
      pitch: (x.tMs >= 8000 && x.tMs < 9000) ? 20 : x.tMs >= 20000 ? 15 : 0, // angguk 1 dtk; dtk 20+ pindah posisi
    }));
    expect(detectNods(nod)).toHaveLength(1);
  });
});

describe("Skor Lelah Mata", () => {
  const fresh = (over: Partial<EyeMetrics> = {}): EyeMetrics => ({
    quality: "ok",
    source: "blendshape",
    calibration: null,
    durationMs: 180_000,
    validRatio: 0.95,
    poseRejectedRatio: 0,
    lowLightRatio: 0,
    effectiveFps: 30,
    blinkReliable: true,
    qualityIssues: [],
    perclos: 0.02,
    blinkCount: 45,
    blinksPerMinute: 15,
    longBlinkCount: 1,
    longClosureCount: 0,
    droopyRatio: 0.05,
    meanClosure: 0.1,
    meanBlinkMs: 150,
    yawnCount: 0,
    nodCount: 0,
    ...over,
    lowEyelidRatio: over.lowEyelidRatio ?? over.droopyRatio ?? 0.05,
  });
  // 7 sesi garis dasar (tes harian 7 hari pertama). Ambang n=7: lebih buruk ≈ 2,08 sd, jauh lebih buruk ≈ 2,62 sd.
  const week = [0.1, 0.12, 0.09, 0.11, 0.1, 0.08, 0.13].map((c, i) => fresh({ meanClosure: c, meanBlinkMs: 140 + i * 5, perclos: 0.02 + (i % 3) * 0.003 }));
  const baseline = buildEyeBaseline(week);

  it("sesi seperti biasanya → 'belum terlihat tanda lelah' + bukan jaminan + info banyaknya sesi", () => {
    const f = assessEyeFatigue(fresh({ meanClosure: 0.11, meanBlinkMs: 155 }), baseline);
    expect(f).toMatchObject({ basis: "baseline", level: "tidak_ada_tanda", score: null });
    expect(f.note).toMatch(/bukan jaminan/);
    expect(f.note).toMatch(/7 sesi/);
  });

  it("mata jauh lebih sayu + kedipan melambat → lelah dengan alasannya", () => {
    const f = assessEyeFatigue(fresh({ meanClosure: 0.3, meanBlinkMs: 260 }), baseline);
    expect(f.level).toBe("lelah");
    expect(f.reasons).toContain("Mata lebih sayu dari biasanya");
    expect(f.reasons).toContain("Kedipan lebih lambat dari biasanya");
  });

  it("perbedaan kecil (masih dalam variasi) → tidak ada tanda; cukup jelas → agak lelah", () => {
    expect(assessEyeFatigue(fresh({ meanClosure: 0.16 }), baseline).level).toBe("tidak_ada_tanda");
    expect(assessEyeFatigue(fresh({ meanClosure: 0.215 }), baseline).level).toBe("agak_lelah");
  });

  it("garis dasar sedikit sesi = ambang lebar (lebih hati-hati): perubahan sedang belum dinilai buruk", () => {
    const b3 = buildEyeBaseline(week.slice(0, 3));
    expect(assessEyeFatigue(fresh({ meanClosure: 0.215 }), b3).level).toBe("tidak_ada_tanda");
  });

  it("tanpa garis dasar: TIDAK PERNAH 'tidak ada tanda' — mata sayu belum bisa dinilai", () => {
    const f = assessEyeFatigue(fresh(), null);
    expect(f.level).toBe("tidak_terbaca");
    expect(f.note).toMatch(/2 kali Cek Mata/);
    expect(assessEyeFatigue(fresh({ meanClosure: 0.5 }), null).level).toBe("tidak_terbaca");
  });

  it("kalibrasi manual saja tidak cukup (ambangnya tidak bersumber) → tetap belum bisa dinilai, bukan 'aman'", () => {
    const manual: EyeCalibration = { source: "blendshape", open: 0.05, closed: 0.45, method: "manual" };
    expect(assessEyeFatigue(fresh({ calibration: manual, meanClosure: 0.08 }), null).level).toBe("tidak_terbaca");
  });

  it("terpejam jauh lebih lama → lelah sejak hari pertama (tanpa garis dasar)", () => {
    const f = assessEyeFatigue(fresh({ longClosureCount: 1 }), null);
    expect(f).toMatchObject({ level: "lelah", basis: "tanda_jelas" });
  });

  it("menguap & terangguk = informasi saja, tidak menentukan tingkat", () => {
    const f = assessEyeFatigue(fresh({ yawnCount: 2, nodCount: 1 }), null);
    expect(f.level).toBe("tidak_terbaca");
    expect(f.info).toEqual(["Menguap 2×", "Kepala terangguk 1×"]);
    expect(assessEyeFatigue(fresh({ yawnCount: 3 }), baseline).level).toBe("tidak_ada_tanda");
  });

  it("data kurang → tidak terbaca", () => {
    expect(assessEyeFatigue(fresh({ quality: "insufficient", perclos: null }), baseline).level).toBe("tidak_terbaca");
  });
});

/** Garis dasar dari beberapa sesi normal yang diproses lewat pipeline yang sama (variasi kecil antar-hari). */
function baselineFrom(make: (variant: number) => EyeSample[], calib: EyeCalibration, n = 7) {
  return buildEyeBaseline(Array.from({ length: n }, (_, i) => computeEyeMetrics(make(i), {}, calib)));
}

describe("kasus user 9 Des malam: fps 9,6 di laptop", () => {
  const calib = calibrateEyes(series(2, () => 0.05), series(2, () => 0.45))!;
  const make = (sayu: boolean, v = 0) =>
    series(
      57,
      (t) => {
        if (sayu && t >= 20_000 && t < 40_000) return 0.25;
        for (const s of [3000, 9000, 14000, 45000, 52000]) if (t >= s && t < s + 300) return 0.45;
        return 0.05 + v * 0.004;
      },
      () => 0.3,
      9.6,
    );

  it("fps rendah TIDAK membuat kualitas jadi poor; hanya kedipan yang tidak dinilai", () => {
    const m = computeEyeMetrics(make(true), {}, calib);
    expect(m.effectiveFps).toBeLessThan(10);
    expect(m.quality).toBe("ok");
    expect(m.blinkReliable).toBe(false);
    expect(m.qualityIssues).toEqual(["low_fps"]);
  });

  it("tanpa garis dasar: 20 dtk sayu di tengah tes TERDETEKSI sejak hari pertama, dengan catatan fps yang jujur", () => {
    const f = assessEyeFatigue(computeEyeMetrics(make(true), {}, calib), null);
    expect(f.level).toBe("agak_lelah");
    expect(f.reasons[0]).toMatch(/Mata menyayu/);
    expect(f.note).toMatch(/fps/);
    expect(f.note).not.toMatch(/Wajah sering tidak terlihat/);
  });

  it("dengan garis dasar 7 hari: mata sayu terdeteksi; kedipan tidak dinilai di fps rendah", () => {
    const f = assessEyeFatigue(computeEyeMetrics(make(true), {}, calib), baselineFrom((v) => make(false, v), calib));
    expect(["agak_lelah", "lelah"]).toContain(f.level);
    expect(f.reasons).toContain("Mata lebih sayu dari biasanya");
    expect(f.reasons).not.toContain("Kedipan lebih lambat dari biasanya");
  });

  it("qualityNote menyebut penyebab sebenarnya", () => {
    expect(qualityNote(computeEyeMetrics(make(true), {}, calib))).toMatch(/Kamera\/perangkat lambat/);
  });
});

describe("kasus user 9 Des (sesi ke-3): EAR, 11,4 fps, kelopak bergetar saat ditahan sayu", () => {
  const calib = calibrateEyes(series(2, () => 0.06, () => 0.3, 11.4), series(2, () => 0.1, () => 0.1, 11.4))!;
  const make = (sayu: boolean, v = 0) =>
    series(
      29,
      () => 0.08,
      (t) => {
        if (sayu && t >= 4500 && t < 24500) return 0.2 + 0.04 * Math.sin((2 * Math.PI * 3 * t) / 1000);
        for (const b of [1500, 9000, 16000, 26000]) if (t >= b && t < b + 250) return 0.1;
        return 0.3 - v * 0.002;
      },
      11.4,
    );

  it("kalibrasi memakai EAR (cadangan saat skor kedip tidak membedakan)", () => {
    expect(calib.source).toBe("ear");
  });

  it("getaran kelopak tidak menelan waktu mata sayu (metrik informasi)", () => {
    const m = computeEyeMetrics(make(true), {}, calib);
    expect(m.lowEyelidRatio!).toBeGreaterThan(0.55);
    expect(m.droopyRatio!).toBeGreaterThan(0.5);
  });

  it("dengan garis dasar: mata ditahan sayu → lelah; sesi normal → tidak ada tanda", () => {
    const b = baselineFrom((v) => make(false, v), calib);
    expect(assessEyeFatigue(computeEyeMetrics(make(true), {}, calib), b).level).toBe("lelah");
    expect(assessEyeFatigue(computeEyeMetrics(make(false, 3), {}, calib), b).level).toBe("tidak_ada_tanda");
  });
});

describe("data asli user 9 Des (CSV berlabel)", () => {
  const calib: EyeCalibration = { source: "ear", open: 0.258, closed: 0.029, method: "manual" };
  const wobble = (t: number, mid: number, amp: number) => mid + amp * Math.sin((2 * Math.PI * 0.7 * t) / 1000);
  const blinkAt = (t: number, starts: number[]) => starts.some((b) => t >= b && t < b + 200);
  const session = (withClosed: boolean) =>
    series(
      withClosed ? 63 : 45,
      () => null,
      (t) => {
        if (blinkAt(t, [2000, 7000, 12000, 18000, 56000, 60000])) return 0.05;
        if (t < 24_000) return wobble(t, 0.26, 0.025);
        if (t < 45_000) return wobble(t, 0.202, 0.017);
        if (t < 53_500) return 0.029;
        return wobble(t, 0.27, 0.012);
      },
      10,
    );

  it("sesi penuh (sayu + pejam 8 dtk): pejam 8 dtk = pencilan jauh dari kedipan → lelah sejak hari pertama", () => {
    const m = computeEyeMetrics(session(true), {}, calib);
    expect(m.longClosureCount).toBe(1);
    expect(assessEyeFatigue(m, null)).toMatchObject({ level: "lelah", basis: "tanda_jelas" });
  });

  it("normal lalu sayu (tanpa pejam), tanpa garis dasar → 'agak lelah' karena mata menyayu di tengah tes", () => {
    const f = assessEyeFatigue(computeEyeMetrics(session(false), {}, calib), null);
    expect(f.level).toBe("agak_lelah");
    expect(f.reasons[0]).toMatch(/Mata menyayu/);
  });

  it("bagian normal saja → tidak ada peringatan palsu", () => {
    const normal = series(24, () => null, (t) => (blinkAt(t, [2000, 7000, 12000, 18000]) ? 0.05 : wobble(t, 0.26, 0.025)), 10);
    const m = computeEyeMetrics(normal, {}, calib);
    expect(m.longClosureCount).toBe(0);
    expect(assessEyeFatigue(m, null).level).not.toBe("lelah");
  });
});

describe("garis dasar Cek Mata", () => {
  const sess = (perclos: number, meanClosure = 0.1, quality: EyeMetrics["quality"] = "ok"): EyeMetrics => ({
    quality,
    source: "blendshape",
    calibration: null,
    durationMs: 180_000,
    validRatio: 0.95,
    poseRejectedRatio: 0,
    lowLightRatio: 0,
    effectiveFps: 30,
    blinkReliable: true,
    qualityIssues: [],
    perclos,
    blinkCount: 40,
    blinksPerMinute: 13,
    longBlinkCount: 1,
    longClosureCount: 0,
    droopyRatio: 0.05,
    lowEyelidRatio: 0.05,
    meanClosure,
    meanBlinkMs: 150,
    yawnCount: 0,
    nodCount: 0,
  });
  const history = [sess(0.02), sess(0.03, 0.11), sess(0.025, 0.09), sess(0.02, 0.1)];

  it("butuh ≥ 2 sesi berkualitas ok (simpangan baku)", () => {
    expect(buildEyeBaseline([sess(0.02), sess(0.02, 0.1, "poor")])).toBeNull();
    expect(buildEyeBaseline([sess(0.02), sess(0.02, 0.1, "poor"), sess(0.02)])?.sessions).toBe(2);
    expect(buildEyeBaseline(history)?.sessions).toBe(4);
  });

  it("normal, mata sayu, dan PERCLOS jauh lebih tinggi", () => {
    const b = buildEyeBaseline(history);
    expect(compareEyeToBaseline(sess(0.03), b).status).toBe("normal");
    const sayu = compareEyeToBaseline(sess(0.03, 0.4), b);
    expect(sayu.status).toBe("much_worse");
    expect("reasons" in sayu ? sayu.reasons : []).toContain("Mata lebih sayu dari biasanya");
    expect(compareEyeToBaseline(sess(0.15), b).status).toBe("much_worse");
  });

  it("sesi berkualitas buruk tidak dinilai", () => {
    expect(compareEyeToBaseline(sess(0.3, 0.1, "poor"), buildEyeBaseline(history)).status).toBe("unreliable");
  });
});

describe("mata menyayu di tengah tes (sejak hari pertama, tanpa garis dasar)", () => {
  const calib: EyeCalibration = { source: "ear", open: 0.258, closed: 0.029, method: "manual" };
  // derau EAR deterministik ± 0,02 di sekitar 0,26 (mata terbuka), kedip tiap 4 dtk
  const noise = (t: number) => 0.012 * Math.sin(t / 377) + 0.008 * Math.sin(t / 1311 + 1);
  const blink = (t: number) => t % 4000 < 200;
  const make = (sec: number, droopy: [number, number] | null) =>
    series(sec, () => null, (t) => (blink(t) ? 0.05 : droopy && t >= droopy[0] * 1000 && t < droopy[1] * 1000 ? 0.202 + noise(t) : 0.26 + noise(t)), 10);

  it("replika CSV user: sayu 20 dtk di tengah tes 60 dtk → terdeteksi, 'agak lelah' sejak hari pertama", () => {
    const m = computeEyeMetrics(make(60, [25, 45]), {}, calib);
    expect(m.menyayuMs!).toBeGreaterThanOrEqual(15_000);
    const f = assessEyeFatigue(m, null);
    expect(f).toMatchObject({ level: "agak_lelah", basis: "tanda_jelas" });
    expect(f.reasons[0]).toMatch(/Mata menyayu ±\d+ dtk di tengah tes/);
  });

  it("tes 3 menit dengan mata normal → tidak ada peringatan palsu", () => {
    const m = computeEyeMetrics(make(180, null), {}, calib);
    expect(m.menyayuMs).toBe(0);
  });

  it("mata sayu SEPANJANG tes → tidak tertangkap di sini (tugas garis dasar), dan tidak dinilai 'aman'", () => {
    const allDroopy = series(60, () => null, (t) => (blink(t) ? 0.05 : 0.202 + noise(t)), 10);
    const m = computeEyeMetrics(allDroopy, {}, calib);
    expect(m.menyayuMs).toBe(0);
    expect(assessEyeFatigue(m, null).level).toBe("tidak_terbaca");
  });

  it("tes terlalu pendek (< 8 jendela 5 dtk) → tidak dinilai (null)", () => {
    expect(computeEyeMetrics(make(30, [10, 25]), {}, calib).menyayuMs).toBeNull();
  });

  it("menyayu ikut Tenaga sebagai tanda kuning", () => {
    const r = assessTenaga({ kss: 3, sleepHours: 8, eye: { quality: "ok", baseline: "no_baseline", longClosureCount: 0, nodCount: 0, menyayuMs: 15000 } });
    expect(r.level).toBe("kuning");
    expect(r.reasons).toContain("MATA_MENYAYU");
  });
});
