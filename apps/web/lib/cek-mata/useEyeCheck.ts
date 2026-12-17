// SALINAN dari model/packages/hooks/src/cek-mata/useEyeCheck.ts (memakai React 19 milik web).
// Ubah di model/ dulu, lalu salin ke sini supaya keduanya tetap sama.
/**
 * Hook Cek Mata — LOGIKA SAJA, tanpa tampilan (B yang mendesain meter mata & layar kalibrasi).
 *
 * Alur yang disarankan:
 *   const eye = useEyeCheck({ calibration: simpanan });       // kalibrasi tersimpan per perangkat
 *   useEffect(() => { eye.preload().catch(() => {}); }, []);   // muat model lebih awal
 *   await eye.start();                                         // false → tanpa kamera, Tes Reaksi tetap jalan
 *   if (!eye.calibration) {                                    // sekali saja per perangkat
 *     const c = await eye.calibrate({ onStep: tampilkanPetunjuk }); // "buka mata 2 dtk" → "pejamkan sampai getar"
 *     if (c) simpanKeLocalStorage(c);
 *   }
 *   t.start();                                                 // Tes Reaksi
 *   ... onFinish: const metrik = eye.stop();
 *
 * Privasi: frame hanya diproses di HP (web worker). Yang keluar hanya angka.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  autoCalibrate,
  calibrateEyes,
  closureOf,
  computeEyeMetrics,
  eyeGuidance,
  samplesToCsv,
  YAWN_DEFAULTS,
  type EyeCalibration,
  type EyeGuidance,
  type EyeMetrics,
  type EyeMetricsOptions,
  type EyeSample,
} from "@narik-waras/models";
import type { EyeWorkerIn, EyeWorkerOut } from "./eye-worker";

export const MEDIAPIPE_VERSION = "1.3.0";
export const DEFAULT_WASM_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
export const DEFAULT_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

export type EyeCheckStatus = "idle" | "loading" | "running" | "calibrating" | "stopped" | "denied" | "unsupported" | "error";

/** Langkah kalibrasi untuk ditampilkan B. */
export type CalibrationStep = "open" | "closed" | "done" | "failed";

export interface UseEyeCheckOptions {
  /** Frame per detik maksimal. Kedipan ±100–300 ms → butuh ≥ 20–30 fps. [teknis] */
  fps?: number;
  /** Lebar gambar yang dikirim ke model (diperkecil supaya cepat). [teknis] */
  analysisWidth?: number;
  wasmBase?: string;
  modelUrl?: string;
  metrics?: Partial<EyeMetricsOptions>;
  /** Kalibrasi tersimpan (mis. dari localStorage) supaya tidak perlu kalibrasi ulang. */
  calibration?: EyeCalibration | null;
}

/** Sumber gambar alternatif selain kamera (untuk uji). */
export type EyeSource = HTMLVideoElement | HTMLCanvasElement;

type VideoWithRvfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (h: number) => void;
};

const EMPTY_LIVE = {
  face: false,
  closure: null,
  rawBlink: null,
  rawEar: null,
  fps: 0,
  guidance: "no_face" as EyeGuidance,
  yaw: null,
  pitch: null,
  brightness: null,
  yawning: false,
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* tidak semua perangkat */
  }
};

export function useEyeCheck(options: UseEyeCheckOptions = {}) {
  const [status, setStatus] = useState<EyeCheckStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [delegate, setDelegate] = useState<"GPU" | "CPU" | null>(null);
  const [calibration, setCalibration] = useState<EyeCalibration | null>(options.calibration ?? null);
  const [calibrationStep, setCalibrationStep] = useState<CalibrationStep | null>(null);
  const [live, setLive] = useState<{
    face: boolean;
    /** 0 = terbuka … 1 = terpejam, sudah dinormalisasi ke mata pengguna. */
    closure: number | null;
    /** Nilai mentah (untuk diagnosis). */
    rawBlink: number | null;
    rawEar: number | null;
    fps: number;
    /** Petunjuk posisi/cahaya untuk pengguna (teks: GUIDANCE_TEXT dari models). */
    guidance: EyeGuidance;
    yaw: number | null;
    pitch: number | null;
    brightness: number | null;
    /** Mulut sedang terbuka lebar (kemungkinan menguap). */
    yawning: boolean;
  }>(EMPTY_LIVE);
  const [metrics, setMetrics] = useState<EyeMetrics | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const optsRef = useRef(options);
  // Opsi terbaru dibaca callback (preload/start); diperbarui setelah render, bukan saat render (aturan React 19).
  useEffect(() => {
    optsRef.current = options;
  });
  const calibRef = useRef<EyeCalibration | null>(options.calibration ?? null);

  const workerRef = useRef<Worker | null>(null);
  const readyRef = useRef<Promise<void> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<EyeSource | null>(null);
  const samplesRef = useRef<EyeSample[]>([]);
  const loopRef = useRef<{ interval?: number; rvfc?: number }>({});
  const busyRef = useRef(false);
  const runningRef = useRef(false);
  const lastSentRef = useRef(0);
  const autoCalibRef = useRef<EyeCalibration | null>(null);
  const fpsWindowRef = useRef<number[]>([]);
  const counters = useRef({ sent: 0, received: 0, errors: 0 });
  const lastBrightnessRef = useRef<number | null>(null);
  /** Waktu proses model per frame (60 terakhir) — penyebab utama fps rendah. */
  const procMsRef = useRef<number[]>([]);
  /** Sampel sesi terakhir (tetap tersedia setelah stop, untuk ekspor CSV). */
  const lastSessionRef = useRef<EyeSample[]>([]);

  const supported = () =>
    typeof window !== "undefined" && typeof Worker !== "undefined" && typeof createImageBitmap !== "undefined";

  const handleResult = (m: Extract<EyeWorkerOut, { type: "result" }>) => {
    busyRef.current = false;
    counters.current.received++;
    procMsRef.current.push(m.procMs);
    if (procMsRef.current.length > 60) procMsRef.current.shift();
    if (!runningRef.current) return;
    if (m.brightness !== null) lastBrightnessRef.current = m.brightness; // diukur tiap beberapa frame
    const sample: EyeSample = {
      tMs: m.tMs,
      ear: m.ear,
      blink: m.blink,
      yaw: m.yaw,
      pitch: m.pitch,
      brightness: m.brightness,
      jaw: m.jaw,
    };
    samplesRef.current.push(sample);

    // fps nyata (jendela 1 detik)
    const w = fpsWindowRef.current;
    w.push(m.tMs);
    while (w.length && m.tMs - w[0]! > 1000) w.shift();

    // Meter mata: pakai kalibrasi manual; kalau belum ada, perkiraan otomatis (diperbarui tiap 30 sampel).
    let calib = calibRef.current;
    if (!calib) {
      if (samplesRef.current.length % 30 === 1) autoCalibRef.current = autoCalibrate(samplesRef.current.slice(-900));
      calib = autoCalibRef.current;
    }
    setLive({
      face: m.face,
      closure: calib ? closureOf(sample, calib) : null,
      rawBlink: m.blink,
      rawEar: m.ear,
      fps: w.length,
      guidance: eyeGuidance({ ...sample, brightness: lastBrightnessRef.current }, optsRef.current.metrics?.pose),
      yaw: m.yaw,
      pitch: m.pitch,
      brightness: lastBrightnessRef.current,
      yawning: m.jaw !== null && m.jaw >= YAWN_DEFAULTS.jawOn,
    });
  };

  /** Memuat worker + model (boleh dipanggil lebih awal supaya tes langsung siap). */
  const preload = useCallback((): Promise<void> => {
    if (readyRef.current) return readyRef.current;
    if (!supported()) return Promise.reject(new Error("unsupported"));
    const w = new Worker(new URL("./eye-worker.ts", import.meta.url), { type: "module" });
    workerRef.current = w;
    readyRef.current = new Promise<void>((resolve, reject) => {
      w.addEventListener("message", (e: MessageEvent<EyeWorkerOut>) => {
        const m = e.data;
        if (m.type === "ready") {
          setDelegate(m.delegate);
          resolve();
        } else if (m.type === "result") {
          handleResult(m);
        } else if (m.type === "error") {
          if (runningRef.current) {
            busyRef.current = false; // satu frame gagal: lanjut
            counters.current.errors++;
            setError(`frame gagal (${counters.current.errors}x): ${m.message}`);
          } else {
            reject(new Error(m.message));
          }
        }
      });
      w.addEventListener("error", (ev) => reject(new Error(ev.message || "worker gagal dimuat")));
    });
    w.postMessage({
      type: "init",
      wasmBase: optsRef.current.wasmBase ?? DEFAULT_WASM_BASE,
      modelUrl: optsRef.current.modelUrl ?? DEFAULT_MODEL_URL,
    } satisfies EyeWorkerIn);
    readyRef.current.catch(() => {
      readyRef.current = null;
      w.terminate();
      workerRef.current = null;
    });
    return readyRef.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopLoop = () => {
    const l = loopRef.current;
    if (l.interval !== undefined) window.clearInterval(l.interval);
    const v = sourceRef.current as VideoWithRvfc | null;
    if (l.rvfc !== undefined && v?.cancelVideoFrameCallback) v.cancelVideoFrameCallback(l.rvfc);
    loopRef.current = {};
  };

  const releaseCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  /** Kirim satu frame ke worker bila worker sedang tidak sibuk dan batas fps belum terlampaui. */
  const pump = async () => {
    const s = sourceRef.current;
    const w = workerRef.current;
    if (!runningRef.current || !s || !w || busyRef.current) return;
    if (s instanceof HTMLVideoElement && s.readyState < 2) return;
    const now = performance.now();
    const minGap = 1000 / (optsRef.current.fps ?? 30);
    if (now - lastSentRef.current < minGap * 0.9) return;
    busyRef.current = true;
    lastSentRef.current = now;
    try {
      const srcW = s instanceof HTMLVideoElement ? s.videoWidth : s.width;
      const targetW = Math.min(optsRef.current.analysisWidth ?? 320, srcW || 320);
      const bitmap = await createImageBitmap(s, { resizeWidth: targetW, resizeQuality: "low" });
      w.postMessage({ type: "frame", bitmap, tMs: now } satisfies EyeWorkerIn, [bitmap]);
      counters.current.sent++;
    } catch {
      busyRef.current = false;
    }
  };

  const startLoop = (src: EyeSource) => {
    const v = src as VideoWithRvfc;
    if (src instanceof HTMLVideoElement && v.requestVideoFrameCallback) {
      // Tangkap setiap frame kamera baru (lebih rapat dari setInterval).
      const onFrame = () => {
        if (!runningRef.current) return;
        void pump();
        loopRef.current.rvfc = v.requestVideoFrameCallback!(onFrame);
      };
      loopRef.current.rvfc = v.requestVideoFrameCallback(onFrame);
    } else {
      loopRef.current.interval = window.setInterval(() => void pump(), Math.round(1000 / (optsRef.current.fps ?? 30) / 2));
    }
  };

  /**
   * Membuka kamera depan (atau `source` untuk uji) dan mulai menganalisis.
   * Mengembalikan false bila Cek Mata tidak bisa jalan — Tes Reaksi tetap boleh lanjut.
   */
  const start = useCallback(
    async (source?: EyeSource): Promise<boolean> => {
      if (runningRef.current) return true;
      if (!supported()) {
        setStatus("unsupported");
        return false;
      }
      setStatus("loading");
      setError(null);
      setMetrics(null);
      try {
        const ready = preload();
        let src: EyeSource;
        if (source) {
          src = source;
        } else {
          if (!navigator.mediaDevices?.getUserMedia) {
            setStatus("unsupported");
            setError(
              window.isSecureContext
                ? "Browser ini tidak menyediakan akses kamera."
                : `Kamera hanya bisa dipakai di https:// atau http://localhost / 127.0.0.1 (sekarang: ${location.origin}).`,
            );
            return false;
          }
          const video = videoRef.current;
          if (!video) throw new Error("videoRef belum dipasang ke elemen <video>");
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
            audio: false,
          });
          streamRef.current = stream;
          video.muted = true;
          video.playsInline = true;
          video.srcObject = stream;
          await video.play();
          src = video;
        }
        await ready;
        sourceRef.current = src;
        samplesRef.current = [];
        lastBrightnessRef.current = null;
        autoCalibRef.current = null;
        fpsWindowRef.current = [];
        counters.current = { sent: 0, received: 0, errors: 0 };
        busyRef.current = false;
        runningRef.current = true;
        setStatus("running");
        startLoop(src);
        return true;
      } catch (err) {
        releaseCamera();
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") setStatus("denied");
        else if (name === "NotFoundError" || name === "OverconstrainedError") {
          setStatus("unsupported");
          setError(
            name === "NotFoundError"
              ? "Tidak ada kamera yang terdeteksi oleh browser. Cek: kamera menyala (tombol/penutup fisik laptop), Windows Settings → Privacy & security → Camera aktif, dan driver kamera tidak dinonaktifkan."
              : "Kamera tidak mendukung pengaturan yang diminta.",
          );
        } else if (name === "NotReadableError") {
          setStatus("error");
          setError("Kamera sedang dipakai aplikasi lain (Zoom/Meet/Kamera/tab lain) atau diblokir Windows. Tutup aplikasinya lalu coba lagi.");
        } else {
          setStatus("error");
          setError(err instanceof Error ? err.message : String(err));
        }
        return false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preload],
  );

  /**
   * Kalibrasi pribadi (kamera harus sudah jalan): 2 dtk mata terbuka biasa, lalu 2 dtk terpejam.
   * HP bergetar saat waktunya membuka mata lagi. Sampel kalibrasi TIDAK ikut dihitung di hasil tes.
   * Mengembalikan kalibrasi, atau null bila gagal (wajah tidak terlihat / mata tidak terpejam).
   */
  const calibrate = useCallback(
    async (opts: { openMs?: number; closedMs?: number; onStep?: (s: CalibrationStep) => void } = {}) => {
      if (!runningRef.current) return null;
      const { openMs = 2000, closedMs = 2000, onStep } = opts;
      const step = (s: CalibrationStep) => {
        setCalibrationStep(s);
        onStep?.(s);
      };
      setStatus("calibrating");

      step("open");
      await sleep(400); // beri waktu membaca petunjuk
      const openFrom = samplesRef.current.length;
      await sleep(openMs);
      const openSamples = samplesRef.current.slice(openFrom);

      step("closed");
      vibrate(80);
      await sleep(700); // waktu untuk memejamkan mata
      const closedFrom = samplesRef.current.length;
      await sleep(closedMs);
      const closedSamples = samplesRef.current.slice(closedFrom);
      vibrate([80, 60, 80]); // tanda: buka mata lagi

      const c = calibrateEyes(openSamples, closedSamples, optsRef.current.metrics?.source ?? "blendshape");
      if (c) {
        calibRef.current = c;
        setCalibration(c);
        step("done");
      } else {
        step("failed");
      }
      samplesRef.current = []; // hasil tes hanya dari setelah kalibrasi
      fpsWindowRef.current = [];
      if (runningRef.current) setStatus("running");
      return c;
    },
    [],
  );

  /** Hapus kalibrasi (mis. ganti perangkat / hasil terasa salah). */
  const resetCalibration = useCallback(() => {
    calibRef.current = null;
    setCalibration(null);
    setCalibrationStep(null);
  }, []);

  /** Berhenti, menutup kamera, dan mengembalikan metrik (null bila tidak sedang jalan). */
  const stop = useCallback((): EyeMetrics | null => {
    if (!runningRef.current) return null;
    runningRef.current = false;
    stopLoop();
    releaseCamera();
    sourceRef.current = null;
    lastSessionRef.current = samplesRef.current;
    const m = computeEyeMetrics(samplesRef.current, optsRef.current.metrics, calibRef.current);
    setMetrics(m);
    setStatus("stopped");
    setLive(EMPTY_LIVE);
    return m;
  }, []);

  useEffect(
    () => () => {
      runningRef.current = false;
      stopLoop();
      releaseCamera();
      workerRef.current?.postMessage({ type: "close" } satisfies EyeWorkerIn);
      workerRef.current = null;
      readyRef.current = null;
    },
    [],
  );

  return {
    status,
    error,
    /** "GPU" / "CPU": cara model berjalan di perangkat ini. */
    delegate,
    /** Kalibrasi aktif (simpan ke localStorage per perangkat). null = pakai perkiraan otomatis. */
    calibration,
    calibrationStep,
    live,
    metrics,
    videoRef,
    sampleCount: () => samplesRef.current.length,
    debugCounts: () => {
      const p = procMsRef.current;
      const avgProcMs = p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : null;
      return { ...counters.current, busy: busyRef.current, hasWorker: workerRef.current !== null, avgProcMs };
    },
    /**
     * Data mentah sesi (berjalan atau terakhir) sebagai CSV — angka saja, tanpa gambar.
     * Untuk menyetel ambang dari uji tim (NARIK-WARAS-FINAL.md bag. 12). Jangan dikirim ke server.
     */
    exportCsv: () => samplesToCsv(runningRef.current ? samplesRef.current : lastSessionRef.current),
    preload,
    start,
    calibrate,
    resetCalibration,
    stop,
  };
}

export type UseEyeCheck = ReturnType<typeof useEyeCheck>;
