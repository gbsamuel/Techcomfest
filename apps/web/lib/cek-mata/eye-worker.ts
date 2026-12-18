// SALINAN dari model/packages/hooks/src/cek-mata/eye-worker.ts (memakai React 19 milik web).
// Build Next.js menyajikan loader dan WASM dari paket MediaPipe yang terpasang.
/// <reference lib="webworker" />
/**
 * Web worker Cek Mata: menjalankan MediaPipe Face Landmarker di luar thread utama
 * supaya pengukuran waktu Tes Reaksi tidak terganggu.
 *
 * Masuk: frame (ImageBitmap) dari kamera. Keluar: ANGKA saja (EAR, skor kedip).
 * Frame langsung ditutup setelah diproses; tidak ada gambar disimpan atau dikirim ke server.
 */
import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { earFromLandmarks, poseFromMatrix } from "@narik-waras/models";

export type EyeWorkerIn =
  | { type: "init"; wasmBase?: string; modelUrl: string }
  | { type: "frame"; bitmap: ImageBitmap; tMs: number }
  | { type: "close" };

export type EyeWorkerOut =
  | { type: "ready"; delegate: "GPU" | "CPU" }
  | {
      type: "result";
      tMs: number;
      face: boolean;
      ear: number | null;
      blink: number | null;
      yaw: number | null;
      pitch: number | null;
      /** Kecerahan 0..255; hanya diukur tiap beberapa frame (null bila tidak diukur). */
      brightness: number | null;
      /** Skor mulut terbuka (jawOpen) 0..1 — untuk deteksi menguap. */
      jaw: number | null;
      /** Lama model memproses frame ini (ms) — untuk diagnosis fps rendah. */
      procMs: number;
    }
  | { type: "error"; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let landmarker: FaceLandmarker | null = null;
let initPromise: Promise<void> | null = null;
let lastTs = -1;
let frameNo = 0;
let lumaCanvas: OffscreenCanvas | null = null;

const post = (m: EyeWorkerOut) => ctx.postMessage(m);

/** Kecerahan rata-rata (luma) dari gambar yang diperkecil ke 32×24 — murah, cukup untuk "terlalu gelap". */
function measureBrightness(bitmap: ImageBitmap): number | null {
  try {
    lumaCanvas ??= new OffscreenCanvas(32, 24);
    const g = lumaCanvas.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(bitmap, 0, 0, 32, 24);
    const d = g.getImageData(0, 0, 32, 24).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
    return sum / (d.length / 4);
  } catch {
    return null;
  }
}

async function init(wasmBase: string | undefined, modelUrl: string) {
  const fileset = wasmBase
    ? await FilesetResolver.forVisionTasks(wasmBase)
    : {
        wasmLoaderPath: new URL("@mediapipe/tasks-vision/vision_wasm_internal.js", import.meta.url).href,
        wasmBinaryPath: new URL("@mediapipe/tasks-vision/vision_wasm_internal.wasm", import.meta.url).href,
      };
  const make = (delegate: "GPU" | "CPU") =>
    FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      ...(delegate === "GPU" && typeof OffscreenCanvas !== "undefined" ? { canvas: new OffscreenCanvas(1, 1) } : {}),
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true, // untuk posisi kepala (yaw/pitch)
    });
  let delegate: "GPU" | "CPU" = "GPU";
  try {
    landmarker = await make("GPU");
  } catch {
    delegate = "CPU"; // HP tanpa WebGL di worker → CPU
    landmarker = await make("CPU");
  }
  // Pemanasan: deteksi pertama (kompilasi shader/inisialisasi) bisa makan > 1 detik.
  // Dilakukan saat preload supaya frame pertama saat tes sudah cepat.
  try {
    const warm = new OffscreenCanvas(320, 240);
    const g = warm.getContext("2d");
    if (g) {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, 320, 240);
    }
    const bmp = await createImageBitmap(warm);
    landmarker.detectForVideo(bmp, 0);
    bmp.close();
    lastTs = 0;
  } catch {
    // pemanasan gagal tidak fatal
  }
  post({ type: "ready", delegate });
}

ctx.onmessage = async (e: MessageEvent<EyeWorkerIn>) => {
  const msg = e.data;
  try {
    if (msg.type === "init") {
      initPromise ??= init(msg.wasmBase, msg.modelUrl);
      await initPromise;
      return;
    }
    if (msg.type === "close") {
      landmarker?.close();
      landmarker = null;
      ctx.close();
      return;
    }
    if (msg.type === "frame") {
      const { bitmap, tMs } = msg;
      if (!landmarker) {
        bitmap.close();
        return;
      }
      // Timestamp MediaPipe harus naik terus.
      const ts = Math.max(lastTs + 1, Math.round(tMs));
      lastTs = ts;
      const t0 = performance.now();
      const res = landmarker.detectForVideo(bitmap, ts);
      const procMs = performance.now() - t0;
      const w = bitmap.width;
      const h = bitmap.height;
      const brightness = frameNo++ % 5 === 0 ? measureBrightness(bitmap) : null;
      bitmap.close();

      const lm = res.faceLandmarks[0];
      if (!lm) {
        post({ type: "result", tMs, face: false, ear: null, blink: null, yaw: null, pitch: null, brightness, jaw: null, procMs });
        return;
      }
      const cats = res.faceBlendshapes[0]?.categories ?? [];
      const score = (name: string) => cats.find((c) => c.categoryName === name)?.score;
      const bl = score("eyeBlinkLeft");
      const br = score("eyeBlinkRight");
      const mat = res.facialTransformationMatrixes?.[0]?.data;
      const pose = mat ? poseFromMatrix(Array.from(mat)) : null;
      post({
        type: "result",
        tMs,
        face: true,
        ear: earFromLandmarks(lm, w, h),
        blink: bl !== undefined && br !== undefined ? (bl + br) / 2 : null,
        yaw: pose?.yaw ?? null,
        pitch: pose?.pitch ?? null,
        brightness,
        jaw: score("jawOpen") ?? null,
        procMs,
      });
    }
  } catch (err) {
    if (msg.type === "frame") msg.bitmap.close?.();
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
