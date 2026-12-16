/**
 * Halaman uji Tes Reaksi untuk A (bukan desain final — tampilan asli dibuat B).
 * Tujuannya: memastikan hook useReactionTest + logika PVT-B bekerja di browser/HP sungguhan.
 */
import { StrictMode, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { useEyeCheck, useReactionTest, type ReactionTestResult } from "@narik-waras/hooks";
import { JadwalDemo } from "./JadwalDemo";
import {
  FATIGUE_LABEL,
  MIN_EYE_BASELINE_SESSIONS,
  GUIDANCE_TEXT,
  assessEyeFatigue,
  buildEyeBaseline,
  buildBaseline,
  compareToBaseline,
  type EyeCalibration,
  type EyeMetrics,
  type PvtSummary,
} from "@narik-waras/models";

const CALIB_KEY = "nw-eye-calibration";
const loadCalib = (): EyeCalibration | null => {
  try {
    return JSON.parse(localStorage.getItem(CALIB_KEY) ?? "null");
  } catch {
    return null;
  }
};
const STEP_TEXT: Record<string, string> = {
  open: "Lihat layar, mata terbuka biasa…",
  closed: "Pejamkan mata sampai HP bergetar / 2 detik…",
  done: "Kalibrasi berhasil ✓",
  failed: "Kalibrasi gagal: wajah tidak terlihat jelas atau mata kurang terpejam. Coba lagi.",
};

const DURATIONS = [
  { label: "Uji cepat 20 dtk", ms: 20_000 },
  { label: "PVT-B 3 menit", ms: 180_000 },
];

function App() {
  const [durationMs, setDurationMs] = useState(DURATIONS[0]!.ms);
  const [history, setHistory] = useState<PvtSummary[]>([]);
  const [useCamera, setUseCamera] = useState(true);
  const [eyeResult, setEyeResultRaw] = useState<EyeMetrics | null>(null);
  // Riwayat sesi Cek Mata (disimpan di browser) → garis dasar pribadi untuk Skor Lelah Mata.
  const [eyeHistory, setEyeHistory] = useState<EyeMetrics[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("nw-eye-history") ?? "[]");
    } catch {
      return [];
    }
  });
  const setEyeResult = (m: EyeMetrics | null) => {
    setEyeResultRaw(m);
    if (m && m.quality === "ok") {
      setEyeHistory((h) => {
        const next = [...h, m].slice(-14);
        localStorage.setItem("nw-eye-history", JSON.stringify(next));
        return next;
      });
    }
  };
  const config = useMemo(() => ({ durationMs }), [durationMs]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const eye = useEyeCheck({ calibration: loadCalib() });
  // Muat model lebih awal supaya tes langsung siap.
  useEffect(() => {
    eye.preload().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const t = useReactionTest({
    config,
    onFinish: (r: ReactionTestResult) => {
      setHistory((h) => [...h, r.summary]);
      setEyeResult(eye.stop());
    },
    onInterrupt: () => setEyeResult(eye.stop()),
  });

  const startBoth = async () => {
    setEyeResult(null);
    if (useCamera) await eye.start(); // ditolak/tidak ada kamera → Tes Reaksi tetap jalan
    t.start();
  };

  // Kalibrasi sekali per perangkat: kamera dinyalakan, 2 dtk terbuka, 2 dtk terpejam.
  const runCalibration = async () => {
    const ok = await eye.start();
    if (!ok) return;
    const c = await eye.calibrate();
    if (c) localStorage.setItem(CALIB_KEY, JSON.stringify(c));
    // biarkan kamera tetap menyala untuk melihat meter mata; tekan "Matikan kamera" bila selesai
  };

  // Data mentah untuk menyetel ambang dari uji nyata (angka saja, tanpa gambar).
  const downloadCsv = () => {
    const blob = new Blob([eye.exportCsv()], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cek-mata-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Mode lihat meter saja (tanpa Tes Reaksi), untuk mencoba kedip / mata sayu.
  const toggleMeter = async () => {
    if (eye.status === "running") setEyeResult(eye.stop());
    else {
      setEyeResult(null);
      await eye.start();
    }
  };

  // Uji jalur worker tanpa kamera: kanvas kosong → harus "wajah tidak terdeteksi".
  const testWorkerWithCanvas = async () => {
    const c = canvasRef.current!;
    const g = c.getContext("2d")!;
    g.fillStyle = "#888";
    g.fillRect(0, 0, c.width, c.height);
    setEyeResult(null);
    const ok = await eye.start(c);
    if (!ok) return;
    setTimeout(() => setEyeResult(eye.stop()), 6000);
  };

  const latest = t.result?.summary ?? null;
  const baseline = latest ? buildBaseline(history.slice(0, -1), latest.deviceKind) : null;
  const comparison = latest ? compareToBaseline(latest, baseline) : null;

  return (
    <main style={styles.main}>
      <JadwalDemo />
      <h1 style={{ fontSize: 20, margin: 0 }}>Uji Tes Reaksi (playground A)</h1>
      <p style={{ margin: 0, opacity: 0.7, fontSize: 14 }}>
        Ketuk area abu-abu (atau tekan Spasi) secepatnya saat titik muncul. Jangan ketuk sebelum muncul.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {DURATIONS.map((d) => (
          <button
            key={d.ms}
            data-testid={`dur-${d.ms}`}
            disabled={t.status === "running"}
            onClick={() => setDurationMs(d.ms)}
            style={{ ...styles.btn, fontWeight: d.ms === durationMs ? 700 : 400 }}
          >
            {d.label}
          </button>
        ))}
        {t.status !== "running" ? (
          <button data-testid="start" style={styles.primary} onClick={startBoth}>
            Mulai
          </button>
        ) : (
          <button
            data-testid="cancel"
            style={styles.btn}
            onClick={() => {
              t.cancel();
              eye.stop();
            }}
          >
            Batal
          </button>
        )}
      </div>

      <label style={{ fontSize: 14, display: "flex", gap: 6, alignItems: "center" }}>
        <input type="checkbox" checked={useCamera} onChange={(e) => setUseCamera(e.target.checked)} />
        Pakai Cek Mata (kamera depan)
      </label>

      <section style={{ ...styles.card, display: "grid", gap: 8 }}>
        <div style={{ fontSize: 13 }} data-testid="eye-status">
          Cek Mata: {eye.status}
          {eye.delegate ? ` · model: ${eye.delegate}` : " · model: memuat…"}
          {eye.error ? ` · error: ${eye.error}` : ""}
        </div>
        {eye.status === "denied" && (
          <div style={{ fontSize: 13, color: "#b54708" }}>
            Kamera diblokir atau izinnya ditolak. Tes Reaksi tetap jalan tanpa Cek Mata. Kalau kamu sedang di
            panel browser aplikasi Claude, buka halaman ini di Chrome biasa (http://127.0.0.1:5173) lalu izinkan kamera.
          </div>
        )}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <video
            ref={eye.videoRef}
            muted
            playsInline
            style={{ width: 96, height: 72, background: "#222", borderRadius: 8, transform: "scaleX(-1)" }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13 }}>
              Meter mata: {eye.live.face ? "wajah terdeteksi" : "wajah tidak terdeteksi"}
              {eye.live.yawning ? " · 🥱 mulut terbuka lebar" : ""}
            </div>
            <div style={styles.bar}>
              <div
                style={{
                  ...styles.barFill,
                  background: (eye.live.closure ?? 0) >= 0.8 ? "#e5484d" : "#30a46c",
                  width: `${Math.round((eye.live.closure ?? 0) * 100)}%`,
                }}
              />
            </div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              0% = terbuka · 100% = terpejam · {Math.round((eye.live.closure ?? 0) * 100)}%
            </div>
          </div>
        </div>
        {(eye.status === "running" || eye.status === "calibrating") && (
          <div
            data-testid="eye-guidance"
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: eye.live.guidance === "ok" ? "#2f7d4f" : "#b54708",
            }}
          >
            {GUIDANCE_TEXT[eye.live.guidance]}
            {eye.live.yaw !== null && (
              <span style={{ fontWeight: 400, fontSize: 12, opacity: 0.7 }}>
                {" "}· menoleh {Math.abs(eye.live.yaw).toFixed(0)}° · menunduk/mendongak {Math.abs(eye.live.pitch ?? 0).toFixed(0)}°
                {eye.live.brightness !== null ? ` · cahaya ${eye.live.brightness.toFixed(0)}` : ""}
              </span>
            )}
          </div>
        )}
        <div data-testid="eye-raw" style={{ fontSize: 12, fontFamily: "monospace", opacity: 0.8 }}>
          mentah: skor kedip {eye.live.rawBlink?.toFixed(2) ?? "–"} · EAR {eye.live.rawEar?.toFixed(3) ?? "–"} · {eye.live.fps}{" "}
          fps · kalibrasi:{" "}
          {eye.calibration
            ? `manual (${eye.calibration.source}: buka ${eye.calibration.open.toFixed(2)} / pejam ${eye.calibration.closed.toFixed(2)})`
            : "belum (pakai perkiraan otomatis)"}
        </div>
        {!eye.calibration && (
          <div style={{ fontSize: 13, color: "#b54708" }}>
            Belum kalibrasi: skala mata memakai perkiraan otomatis. Klik "Kalibrasi mata" saat matamu sedang segar supaya lebih akurat.
          </div>
        )}
        {eye.calibrationStep && eye.status === "calibrating" && (
          <div style={{ fontSize: 18, fontWeight: 600, padding: 12, background: "#fff4d6", borderRadius: 8 }}>
            {STEP_TEXT[eye.calibrationStep]}
          </div>
        )}
        {eye.calibrationStep && eye.status !== "calibrating" && (eye.calibrationStep === "done" || eye.calibrationStep === "failed") && (
          <div style={{ fontSize: 13 }}>{STEP_TEXT[eye.calibrationStep]}</div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button data-testid="calibrate" style={styles.btn} onClick={runCalibration} disabled={eye.status === "calibrating" || t.status === "running"}>
            Kalibrasi mata (4 dtk)
          </button>
          <button data-testid="meter" style={styles.btn} onClick={toggleMeter} disabled={eye.status === "calibrating" || t.status === "running"}>
            {eye.status === "running" ? "Matikan kamera & lihat hasil" : "Coba meter saja (tanpa Tes Reaksi)"}
          </button>
          <button
            style={styles.btn}
            onClick={() => {
              eye.resetCalibration();
              localStorage.removeItem(CALIB_KEY);
            }}
            disabled={!eye.calibration}
          >
            Hapus kalibrasi
          </button>
          <button data-testid="csv" style={styles.btn} onClick={downloadCsv}>
            Unduh data mentah (CSV)
          </button>
        </div>
        <button data-testid="worker-test" style={styles.btn} onClick={testWorkerWithCanvas} disabled={eye.status === "running"}>
          Uji worker tanpa kamera (6 dtk, kanvas kosong)
        </button>
        <canvas ref={canvasRef} width={320} height={240} style={{ display: "none" }} />
      </section>

      <div style={styles.bar}>
        <div style={{ ...styles.barFill, width: `${Math.round(t.progress * 100)}%` }} />
      </div>
      <div style={{ fontSize: 13 }} data-testid="status">
        status: {t.status} · fase: {t.phase} · sisa: {Math.ceil(t.remainingMs / 1000)} dtk
      </div>

      <div data-testid="pad" onPointerDown={t.respond} style={styles.pad}>
        {t.status === "running" && t.phase === "stimulus" && (
          <div
            data-testid="stimulus"
            data-x={t.stimulusPos.x.toFixed(3)}
            data-y={t.stimulusPos.y.toFixed(3)}
            style={{
              ...styles.dot,
              position: "absolute",
              left: `calc(${t.stimulusPos.x * 100}% - 36px)`,
              top: `calc(${t.stimulusPos.y * 100}% - 36px)`,
            }}
          />
        )}
        {t.status === "running" && t.phase === "feedback" && t.lastRtMs !== null && (
          <span style={{ fontSize: 40, fontVariantNumeric: "tabular-nums" }}>{t.lastRtMs} ms</span>
        )}
        {t.status === "running" && t.phase === "waiting" && t.lastWasFalseStart && (
          <span style={{ fontSize: 18 }}>Terlalu cepat — tunggu titiknya</span>
        )}
        {t.status === "interrupted" && <span>Tes dibatalkan karena layar berpindah. Ulangi ya.</span>}
        {t.status === "idle" && <span style={{ opacity: 0.6 }}>Tekan Mulai</span>}
        {t.status === "finished" && <span>Selesai</span>}
      </div>

      {eyeResult &&
        (() => {
          // Garis dasar dari sesi SEBELUM sesi ini.
          const prior = eyeHistory.filter((h) => h !== eyeResult);
          const baselineEye = buildEyeBaseline(prior);
          const f = assessEyeFatigue(eyeResult, baselineEye);
          // Tidak ada warna hijau: Cek Mata tidak pernah boleh memberi kesan "aman".
          const color = f.level === "lelah" ? "#c4321b" : f.level === "agak_lelah" ? "#b54708" : "#555";
          return (
            <section data-testid="eye-fatigue" style={{ ...styles.card, borderColor: color }}>
              <strong style={{ color }}>
                {FATIGUE_LABEL[f.level]}
              </strong>
              <div style={{ fontSize: 13, opacity: 0.8 }}>
                {f.basis === "baseline"
                  ? `Dibandingkan kondisi biasamu (${baselineEye?.sessions} sesi)`
                  : `Hanya episode terpejam panjang yang bisa dinilai (garis dasar: ${prior.filter((h) => h.quality === "ok").length}/${MIN_EYE_BASELINE_SESSIONS} sesi baik)`}
              </div>
              {f.info.length > 0 && (
                <div style={{ fontSize: 13, opacity: 0.8 }}>Info (tidak menentukan hasil): {f.info.join(" · ")}</div>
              )}
              {f.note && <div style={{ fontSize: 13, marginTop: 4, fontWeight: 600 }}>{f.note}</div>}
              {f.reasons.length > 0 && (
                <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 14 }}>
                  {f.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
              <button
                style={{ ...styles.btn, marginTop: 8, fontSize: 12, padding: "4px 8px" }}
                onClick={() => {
                  localStorage.removeItem("nw-eye-history");
                  setEyeHistory([]);
                }}
              >
                Hapus riwayat garis dasar
              </button>
            </section>
          );
        })()}

      {eyeResult && (
        <section data-testid="eye-result" style={styles.card}>
          <strong>Hasil Cek Mata ({eyeResult.source})</strong>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14 }}>
            <li>Kualitas: {eyeResult.quality} (wajah terdeteksi {Math.round(eyeResult.validRatio * 100)}% waktu)</li>
            <li>PERCLOS: {eyeResult.perclos === null ? "–" : `${(eyeResult.perclos * 100).toFixed(1)}%`}</li>
            <li>Kedipan: {eyeResult.blinkCount} ({eyeResult.blinksPerMinute?.toFixed(1) ?? "–"}/menit)</li>
            <li>Kedipan panjang (≥500 ms): {eyeResult.longBlinkCount}</li>
            <li>Mata terpejam lama (≥2 dtk, tanda kantuk terkuat): {eyeResult.longClosureCount}</li>
            <li>Rata-rata durasi kedip: {eyeResult.meanBlinkMs === null ? "–" : `${Math.round(eyeResult.meanBlinkMs)} ms`}</li>
            <li>Menguap: {eyeResult.yawnCount} · kepala terangguk: {eyeResult.nodCount}</li>
            <li>
              Kelopak turun (mata sayu atau terpejam, dihaluskan):{" "}
              {eyeResult.lowEyelidRatio == null ? "–" : `${(eyeResult.lowEyelidRatio * 100).toFixed(1)}% waktu`}
            </li>
            <li>
              Mata sayu saja (setengah terpejam, eksperimental):{" "}
              {eyeResult.droopyRatio === null ? "–" : `${(eyeResult.droopyRatio * 100).toFixed(1)}% waktu`}
            </li>
            <li>Rata-rata ketertutupan: {eyeResult.meanClosure === null ? "–" : `${Math.round(eyeResult.meanClosure * 100)}%`}</li>
            <li>
              fps nyata: {eyeResult.effectiveFps.toFixed(1)}
              {eyeResult.blinkReliable ? "" : " (terlalu rendah → kedipan tidak dinilai)"} · kalibrasi:{" "}
              {eyeResult.calibration?.method ?? "–"}
            </li>
            <li>
              Frame ditolak karena kepala miring: {Math.round(eyeResult.poseRejectedRatio * 100)}% · terlalu gelap:{" "}
              {Math.round(eyeResult.lowLightRatio * 100)}%
            </li>
            <li>Frame dianalisis: {eye.sampleCount()}</li>
            <li data-testid="eye-debug">Diagnosis: {JSON.stringify(eye.debugCounts())}</li>
          </ul>
          <pre data-testid="eye-json" style={{ display: "none" }}>{JSON.stringify(eyeResult)}</pre>
        </section>
      )}

      {latest && (
        <section data-testid="result" style={styles.card}>
          <strong>Hasil terakhir ({latest.deviceKind})</strong>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 14 }}>
            <li>Stimulus: {latest.stimulusCount}</li>
            <li>Median waktu reaksi: {latest.medianRtMs ?? "–"} ms</li>
            <li>Lapse (≥355 ms / tidak merespons): {latest.lapses}</li>
            <li>False start: {latest.falseStarts}</li>
            <li>Waktu cadangan (frame tertunda): {t.result?.timingFallbacks ?? 0}</li>
            <li>
              Skor performa: {latest.performanceScore === null ? "–" : `${Math.round(latest.performanceScore * 100)}%`}
            </li>
            <li>
              Dibanding garis dasar:{" "}
              {comparison?.status === "no_baseline"
                ? `belum ada (butuh ≥3 sesi ${latest.deviceKind}, sekarang ${history.length - 1} sesi sebelumnya)`
                : `${comparison?.status} ${comparison && "reasons" in comparison ? comparison.reasons.join("; ") : ""}`}
            </li>
          </ul>
          <details style={{ marginTop: 8 }}>
            <summary>Data mentah (JSON)</summary>
            <pre style={{ fontSize: 11, overflowX: "auto" }}>{JSON.stringify(t.result, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  main: { fontFamily: "system-ui, sans-serif", maxWidth: 520, margin: "0 auto", padding: 16, display: "grid", gap: 12 },
  btn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #ccc", background: "#fff", fontSize: 15 },
  primary: { padding: "10px 18px", borderRadius: 10, border: "none", background: "#1f6feb", color: "#fff", fontSize: 15 },
  bar: { height: 8, background: "#eee", borderRadius: 4, overflow: "hidden" },
  barFill: { height: "100%", background: "#1f6feb", transition: "width 0.25s linear" },
  pad: {
    position: "relative",
    height: 300,
    borderRadius: 16,
    background: "#e9ecef",
    display: "grid",
    placeItems: "center",
    userSelect: "none",
    touchAction: "manipulation",
    cursor: "pointer",
  },
  dot: { width: 72, height: 72, borderRadius: "50%", background: "#e5484d" },
  card: { border: "1px solid #ddd", borderRadius: 12, padding: 12 },
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
